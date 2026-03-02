import { ReplayEvent } from './types';

export interface Identity {
  login: string;
  avatarUrl: string;
}

export type IdentityMap = Record<string, Identity>;

// Cache to prevent re-fetching across reloads of data
const identityCache: IdentityMap = {};

const FALLBACK_AVATAR = 'https://github.com/ghost.png'; // Generic GitHub ghost

export const resolveIdentities = async (
  events: ReplayEvent[], 
  rawData: any,
  token?: string
): Promise<IdentityMap> => {
  const actors = new Set<string>();
  events.forEach(e => {
    if (e.actor && e.actor !== 'system' && e.actor !== 'ghost') {
      actors.add(e.actor);
    }
  });

  const missingActors: string[] = [];
  
  // 1. Try to resolve from Raw Data (Issues, PRs, Reviews, Commits)
  // This saves API calls
  
  // Helper to cache if found
  const cacheIfFound = (user: any) => {
      if (user && user.login && user.avatar_url) {
          if (actors.has(user.login)) {
              identityCache[user.login] = {
                  login: user.login,
                  avatarUrl: user.avatar_url
              };
          }
      }
  };

  if (rawData) {
      rawData.issues?.forEach((i: any) => cacheIfFound(i.user));
      rawData.backlogIssues?.forEach((i: any) => cacheIfFound(i.user));
      rawData.prs?.forEach((pr: any) => {
          cacheIfFound(pr.user);
          cacheIfFound(pr.merged_by);
          pr.reviews?.forEach((r: any) => cacheIfFound(r.user));
          pr.commits?.forEach((c: any) => {
              cacheIfFound(c.author);
              cacheIfFound(c.committer);
          });
      });
  }

  // 2. Identify missing
  actors.forEach(actor => {
      if (!identityCache[actor]) {
          missingActors.push(actor);
      }
  });

  // 3. Fetch missing from API
  if (missingActors.length > 0) {
      console.log(`[Identity] Fetching ${missingActors.length} missing avatars...`);
      
      // Batch fetch (in parallel but limited)
      const fetchUser = async (username: string) => {
          try {
              const headers: Record<string, string> = {
                  'Accept': 'application/vnd.github.v3+json'
              };
              if (token) headers['Authorization'] = `token ${token}`;
              
              const res = await fetch(`https://api.github.com/users/${username}`, { headers });
              if (res.ok) {
                  const data = await res.json();
                  identityCache[username] = {
                      login: data.login,
                      avatarUrl: data.avatar_url
                  };
              } else {
                  console.warn(`[Identity] Failed to fetch ${username}: ${res.status}`);
                  identityCache[username] = { login: username, avatarUrl: FALLBACK_AVATAR };
              }
          } catch (e) {
              console.error(`[Identity] Error fetching ${username}`, e);
              identityCache[username] = { login: username, avatarUrl: FALLBACK_AVATAR };
          }
      };

      // Run 5 at a time
      const chunkSize = 5;
      for (let i = 0; i < missingActors.length; i += chunkSize) {
          const chunk = missingActors.slice(i, i + chunkSize);
          await Promise.all(chunk.map(fetchUser));
      }
  }

  // 4. Return map for requested actors
  const result: IdentityMap = {};
  actors.forEach(actor => {
      result[actor] = identityCache[actor] || { login: actor, avatarUrl: FALLBACK_AVATAR };
  });
  
  return result;
};
