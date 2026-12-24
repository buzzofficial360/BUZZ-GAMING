import { GameComponentProps } from '../../core/types';
import BuzzGalaxyCrush from './BuzzGalaxyCrush';

export default function BuzzGalaxyCrushWrapper({ onFinish }: GameComponentProps) {
  return (
    <BuzzGalaxyCrush
      onExit={() => onFinish({ won: false, score: 0 })}
      onSyncScore={(score, won) => onFinish({ won, score })}
    />
  );
}
