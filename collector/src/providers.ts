export interface Provider {
  slug: string;
  name: string;
  baseUrl: string;
}

export const PROVIDERS: Provider[] = [
  { slug: "openai", name: "OpenAI", baseUrl: "https://status.openai.com" },
  { slug: "claude", name: "Claude (Anthropic)", baseUrl: "https://status.claude.com" },
  { slug: "github", name: "GitHub", baseUrl: "https://www.githubstatus.com" },
  { slug: "vercel", name: "Vercel", baseUrl: "https://www.vercel-status.com" },
];
