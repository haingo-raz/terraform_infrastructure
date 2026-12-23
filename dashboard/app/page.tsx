import StatusBoard from "@/components/StatusBoard";

export default function HomePage() {
  return (
    <main>
      <header className="page-head">
        <h1>AI Service Status Monitor</h1>
        <p>Daily uptime for OpenAI, Claude, GitHub, and Vercel.</p>
      </header>
      <StatusBoard />
    </main>
  );
}
