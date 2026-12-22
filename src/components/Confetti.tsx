import LottieView from 'lottie-react-native';
import confetti from '../assets/lottie/confetti.json';

export const Confetti = () => (
  <LottieView source={confetti} autoPlay loop={false} resizeMode="cover" style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0 }} />
);
