import { useCallback, useEffect, useState } from 'react';
import {
  DEFAULT_AI_AVATAR,
  DEFAULT_USER_AVATAR,
  type AvatarChoice,
} from '../components/ai/Avatar';

export interface AgentPreferences {
  userAvatar: AvatarChoice;
  aiAvatar: AvatarChoice;
  readAloud: boolean;
}

const DEFAULTS: AgentPreferences = {
  userAvatar: DEFAULT_USER_AVATAR,
  aiAvatar: DEFAULT_AI_AVATAR,
  readAloud: false,
};

export function useAgentPreferences(userId: number | string | undefined) {
  const key = `alwah_agent_prefs_v1:${userId ?? 'guest'}`;
  const [prefs, setPrefs] = useState<AgentPreferences>(DEFAULTS);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AgentPreferences>;
        setPrefs({ ...DEFAULTS, ...parsed });
      }
    } catch {
      setPrefs(DEFAULTS);
    }
  }, [key]);

  const update = useCallback(
    (patch: Partial<AgentPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        try {
          localStorage.setItem(key, JSON.stringify(next));
        } catch {
          // storage is best effort
        }
        return next;
      });
    },
    [key]
  );

  return { prefs, update };
}
