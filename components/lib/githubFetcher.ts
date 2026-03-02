import { ReplayEvent, EventType } from './types';

// Helper to check if a date is within the target day (UTC)
const isSameDay = (dateString: string, targetDate: string) => {
  const d = new Date(dateString);
  const t = new Date(targetDate);
  return (
    d.getUTCFullYear() === t.getUTCFullYear() &&
    d.getUTCMonth() === t.getUTCMonth() &&
    d.getUTCDate() === t.getUTCDate()
  );
};

export class GitHubAPIError extends Error {
    status: number;
    constructor(message: string, status: number) {
        super(message);
        this.status = status;
        this.name = 'GitHubAPIError';
    }
}

export const fetchGithubData = async (owner: string, repo: string, date: string, token?: string): Promise<any> => {
  const baseUrl = `https://api.github.com/repos/${owner}/${repo}`;
  // Ensure we search for the whole day
  const startOfDay = new Date(`${date}T00:00:00Z`).toISOString();
  const endOfDay = new Date(`${date}T23:59:59Z`).toISOString();

  // Simple Caching
  const CACHE_KEY = `gh_cache_${owner}_${repo}_${date}`;
  const CACHE_EXPIRY = 60 * 60 * 1000; // 1 hour

  const getCached = () => {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
          const { timestamp, data } = JSON.parse(cached);
          if (Date.now() - timestamp < CACHE_EXPIRY) {
              console.log("Using cached GitHub data");
              return data;
          }
      }
      return null;
  };

  const setCache = (data: any) => {
      try {
          localStorage.setItem(CACHE_KEY, JSON.stringify({ timestamp: Date.now(), data }));
      } catch (e) {
          console.warn("Failed to cache data", e);
      }
  };

  // If a token is provided, we might want to bypass cache or at least not fail if cache is missing
  // For now, we still check cache first to save API calls.
  const cachedData = getCached();
  if (cachedData) return cachedData;

  // Helper for rate-limited fetch
  const fetchAPI = async (url: string) => {
    const headers: Record<string, string> = {
        'Accept': 'application/vnd.github.v3+json'
    };
    if (token) {
        headers['Authorization'] = `token ${token}`;
    }

    const res = await fetch(url, { headers });
    if (!res.ok) {
        if (res.status === 403) throw new GitHubAPIError("Rate limit exceeded. Please enter a GitHub Token.", 403);
        if (res.status === 404) throw new GitHubAPIError("Repository not found.", 404);
        throw new GitHubAPIError(`GitHub API Error: ${res.status} ${res.statusText}`, res.status);
    }
    return res.json();
  };

  try {
    // 1. Fetch Issues (created on that day)
    const issuesQuery = `repo:${owner}/${repo} created:${date} type:issue`;
    const issuesData = await fetchAPI(`https://api.github.com/search/issues?q=${encodeURIComponent(issuesQuery)}&per_page=100`);
    
    // 2. Fetch Backlog Issues (Open issues, regardless of date, limit 20)
    // Used to populate shared table
    const backlogQuery = `repo:${owner}/${repo} state:open type:issue`;
    const backlogData = await fetchAPI(`https://api.github.com/search/issues?q=${encodeURIComponent(backlogQuery)}&per_page=20&sort=created&order=desc`);

    // 3. Fetch PRs (updated on that day, to catch activity)
    const prsQuery = `repo:${owner}/${repo} updated:${date} type:pr`;
    const prsData = await fetchAPI(`https://api.github.com/search/issues?q=${encodeURIComponent(prsQuery)}&per_page=100`);
    
    const activePRs = prsData.items; 
    
    // 4. For each PR, fetch detailed timeline (commits, reviews)
    // Limit to top 20 active PRs to avoid rate limits
    const prDetailsPromises = activePRs.slice(0, 20).map(async (pr: any) => {
        const number = pr.number;
        
        // Fetch Commits
        const commits = await fetchAPI(`${baseUrl}/pulls/${number}/commits?per_page=100`);
        
        // Fetch Reviews
        const reviews = await fetchAPI(`${baseUrl}/pulls/${number}/reviews?per_page=100`);
        
        return { ...pr, commits, reviews };
    });
    
    const detailedPRs = await Promise.all(prDetailsPromises);

    const result = {
        issues: issuesData.items,
        backlogIssues: backlogData.items,
        prs: detailedPRs,
        date
    };

    // Debug logging
    console.log('[Fetcher] GitHub Data Summary:');
    console.log('  Issues created today:', issuesData.items?.length || 0);
    console.log('  Backlog issues:', backlogData.items?.length || 0);
    console.log('  Active PRs:', detailedPRs?.length || 0);
    if (detailedPRs.length > 0) {
        console.log('  Sample PR:', {
            number: detailedPRs[0].number,
            title: detailedPRs[0].title,
            commits: detailedPRs[0].commits?.length || 0,
            reviews: detailedPRs[0].reviews?.length || 0,
            user: detailedPRs[0].user?.login
        });
    }

    setCache(result);
    return result;

  } catch (error) {
    console.error("GitHub Fetch Error:", error);
    throw error;
  }
};
