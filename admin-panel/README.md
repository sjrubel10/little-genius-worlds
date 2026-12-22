# Admin panel: plan

Not built yet. This is the plan for a separate Next.js site where staff manage learning content. It is never part of the children's app.

## What it does

| Area | Functions |
| --- | --- |
| Content | Create and edit poems and stories in four languages, with a preview |
| Packs | Bundle content into a versioned pack, publish, withdraw |
| Review | Every text needs a second person, a native speaker, before it can be published |
| Staff | Give and remove the `editor`, `reviewer` and `publisher` roles |
| Log | Who changed or published what, and when |

It shows **no children's data**. The Firestore rules already refuse it, even to admins. Usage figures, if ever wanted, must be totals that cannot be traced to a family.

## Structure

```
admin-panel/
  app/(auth)/login
  app/(panel)/{content,packs,review,staff,log}
  lib/firebase-admin.ts   server only
  lib/auth.ts             session and role checks
```

- Import `src/content/schema.ts` and `src/types` from this repository, so the panel cannot publish something the app would reject.
- Staff sign in with Firebase Auth and a second factor. Roles are custom claims set on the server. The app's rules currently check one claim, `admin`; the publish step runs on the server.
- The service-account key exists only in the host's secret store.

## Publishing a pack

1. Validate against `packSchema`.
2. Write the JSON to `packs/{id}-v{version}.json` in Storage. Files are never overwritten.
3. Calculate `sizeBytes` and `sha256` from the stored file.
4. Write `contentPacks/{id}` with `id, version, title, url, sizeBytes, sha256, published`.

The app compares the version, downloads the file and checks the hash before using it. To withdraw a pack set `published` to false. To correct one, publish a higher version.

## Order of work

1. Sign-in, roles and the log
2. Editor with preview
3. Review step
4. Publishing, tested against the Firebase emulators
5. Coloring pages and vocabulary, after adding them to `packSchema` and to the app
