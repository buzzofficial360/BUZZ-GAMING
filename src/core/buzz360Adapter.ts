import { BuzzSaveState, GameId } from './types';

export interface Buzz360FeatureStatus {
  id: string;
  title: string;
  description: string;
  mode: 'local' | 'ready';
  statusLabel: string;
}

/**
 * Interface d'intégration modulaire pour le futur réseau social BUZZ360.
 * Aucun faux utilisateur ni faux classement mondial n'est généré localement.
 * Remplacez ces méthodes par des appels API/WebSocket lors de la connexion à BUZZ360.
 */
export interface Buzz360SocialAdapter {
  readonly isConnected: boolean;
  getFeatures(): Buzz360FeatureStatus[];
  syncProgress(state: BuzzSaveState): Promise<{ ok: boolean; mode: 'local' | 'remote' }>;
  submitScore(gameId: GameId, level: number, score: number): Promise<void>;
  requestFriendInvite(gameId: GameId): Promise<{ shareText: string }>;
}

export const localBuzz360Adapter: Buzz360SocialAdapter = {
  isConnected: false,

  getFeatures() {
    return [
      {
        id: 'daily',
        title: 'Défis quotidiens',
        description: 'Trois objectifs renouvelés chaque jour et enregistrés sur cet appareil.',
        mode: 'local',
        statusLabel: 'Actif en local',
      },
      {
        id: 'trophies',
        title: 'Trophées & récompenses',
        description: 'Débloquez des finitions, véhicules et trophées grâce aux BUZZ Coins et niveaux réussis.',
        mode: 'local',
        statusLabel: 'Actif en local',
      },
      {
        id: 'sync',
        title: 'Sauvegarde sur compte BUZZ360',
        description: 'Exportation JSON prête ; la synchronisation cloud sera branchée au compte utilisateur.',
        mode: 'ready',
        statusLabel: 'Prêt pour intégration',
      },
      {
        id: 'leaderboards',
        title: 'Classements mondiaux & amis',
        description: 'Structure de soumission des scores prête pour le serveur BUZZ360 (aucun faux classement).',
        mode: 'ready',
        statusLabel: 'Prêt pour intégration',
      },
      {
        id: 'tournaments',
        title: 'Tournois & multijoueur',
        description: 'Hooks d’invitations et de rooms prêts pour une connexion temps réel.',
        mode: 'ready',
        statusLabel: 'Prêt pour intégration',
      },
    ];
  },

  async syncProgress() {
    return { ok: true, mode: 'local' };
  },

  async submitScore() {
    // Point d'extension pour l'API BUZZ360
  },

  async requestFriendInvite(gameId: GameId) {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/#game=${gameId}` : '';
    return {
      shareText: `Rejoins-moi sur BUZZ Gaming : ${url}`,
    };
  },
};
