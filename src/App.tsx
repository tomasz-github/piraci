import { HostBoard } from './components/HostBoard';
import { PhoneController } from './components/PhoneController';

export default function App() {
  const params = new URLSearchParams(window.location.search);
  const isPhoneMode = params.get('play') === '1' || params.get('controller') === '1';
  const roomCode = (params.get('room') || 'KURS').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'KURS';

  if (isPhoneMode) {
    return <PhoneController roomCode={roomCode} />;
  }

  return <HostBoard />;
}
