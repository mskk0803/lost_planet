import { GameCanvas } from './components/GameCanvas';

export default function App() {
  return (
    <main
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <GameCanvas />
    </main>
  );
}
