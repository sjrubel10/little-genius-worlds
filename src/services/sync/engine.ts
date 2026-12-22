/** Cloud sync, independent of Firebase. Local data is always the source the app reads from. */
import { backoffMs } from '../../core/rules';
import type { Entity, QueueItem, Repository } from '../../database/repositories';
import type { Child, GameResult, Progress, Reward } from '../../types';

export type SyncRecord = Child | Progress | GameResult | Reward;
export interface PullPage { records: { entity: Entity; value: SyncRecord }[]; deletedChildren: string[]; cursor: string }

export interface CloudGateway {
  /** Merges with what the cloud already has. 'deleted' = the child was removed on another device. */
  push(entity: Entity, value: SyncRecord): Promise<'ok' | 'deleted'>;
  /** Removes the child with all its cloud data and leaves a tombstone for other devices. */
  deleteChild(childId: string): Promise<void>;
  pull(cursor: string | null): Promise<PullPage>;
}

export interface SyncResult { pushed: number; failed: number; pulled: number }
const CURSOR = 'syncCursor';

export class SyncEngine {
  private active: Promise<SyncResult> | null = null;
  constructor(private repo: Repository, private cloud: CloudGateway, private now: () => number = Date.now) {}

  /** Calls made while a sync is running share its result, so nothing is uploaded twice at once. */
  sync(): Promise<SyncResult> {
    this.active ??= this.runOnce().finally(() => { this.active = null; });
    return this.active;
  }

  private async runOnce(): Promise<SyncResult> {
    const result: SyncResult = { pushed: 0, failed: 0, pulled: 0 };
    push: for (;;) {
      const batch = await this.repo.dueQueue();
      if (!batch.length) break;
      for (const item of batch) {
        try {
          await this.pushItem(item);
          await this.repo.markSynced(item);
          result.pushed++;
        } catch {
          result.failed++;
          await this.repo.markFailed(item, this.now() + backoffMs(item.attempts));
          // Several failures in one go means the connection is gone; try again later.
          if (result.failed >= 3) break push;
        }
      }
    }
    if (result.failed >= 3) return result;
    const page = await this.cloud.pull(await this.repo.setting(CURSOR));
    for (const id of page.deletedChildren) await this.repo.deleteChild(id, true);
    const childrenFirst = [...page.records].sort((a, b) => Number(b.entity === 'children') - Number(a.entity === 'children'));
    for (const r of childrenFirst) await this.repo.applyRemote(r.entity, r.value);
    await this.repo.setSetting(CURSOR, page.cursor);
    result.pulled = page.records.length;
    return result;
  }

  private async pushItem(item: QueueItem) {
    if (item.operation === 'delete') return this.cloud.deleteChild(item.entityId);
    const value = await this.repo.record(item.entity, item.entityId);
    if (!value) return; // removed locally after it was queued
    if ((await this.cloud.push(item.entity, value)) === 'deleted')
      await this.repo.deleteChild('childId' in value ? value.childId : value.id, true);
  }
}
