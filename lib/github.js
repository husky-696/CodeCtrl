import { getGithubApiBaseUrl } from './registry.js';

async function handleGithubError(response) {
  if (response.status === 401) {
    throw new Error('Unauthorized: Invalid GitHub token.');
  }
  if (response.status === 403) {
    const rateLimitRemaining = response.headers.get('x-ratelimit-remaining');
    if (rateLimitRemaining === '0') {
      const resetTime = new Date(Number(response.headers.get('x-ratelimit-reset')) * 1000);
      throw new Error(`Rate limit exceeded. Try again after ${resetTime.toLocaleTimeString()}.`);
    }
    throw new Error('Forbidden: Check your token permissions or rate limit.');
  }
  if (response.status === 404) {
    throw new Error('Not Found: The requested resource does not exist.');
  }

  let errorMsg = 'Unknown error';
  try {
    const errorBody = await response.json();
    errorMsg = errorBody.message || errorMsg;
  } catch (e) {
    // If not JSON, leave as Unknown error
  }
  throw new Error(`GitHub API Error: ${response.status} ${response.statusText} - ${errorMsg}`);
}

export async function verifyToken(token) {
  const baseUrl = await getGithubApiBaseUrl();
  const response = await fetch(`${baseUrl}/user`, {
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
    },
  });

  if (!response.ok) {
    await handleGithubError(response);
  }

  const data = await response.json();
  return data.login; // returns github username
}

export async function createRepo(token, repoName) {
  const baseUrl = await getGithubApiBaseUrl();
  const response = await fetch(`${baseUrl}/user/repos`, {
    method: 'POST',
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: repoName,
      private: true,
    }),
  });

  if (!response.ok) {
    await handleGithubError(response);
  }

  const data = await response.json();
  return data.clone_url;
}

export async function getRemoteRepos(token) {
  const baseUrl = await getGithubApiBaseUrl();
  const response = await fetch(`${baseUrl}/user/repos?per_page=100&sort=updated`, {
    headers: {
      Authorization: `token ${token}`,
      Accept: 'application/vnd.github.v3+json',
    },
  });

  if (!response.ok) {
    await handleGithubError(response);
  }

  const data = await response.json();
  return data.map(repo => ({
    name: repo.name,
    clone_url: repo.clone_url,
    private: repo.private,
    updated_at: repo.updated_at
  }));
}
