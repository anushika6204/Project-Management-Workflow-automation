export default function DashboardPage() {
  return (
    <main className="main">
      <h1>Project dashboard</h1>
      <p>Role-specific analytics and delivery summaries.</p>
      <table className="table" aria-label="Recent tasks">
        <thead><tr><th>Task</th><th>Status</th><th>Owner</th></tr></thead>
        <tbody>
          <tr><td>Prepare release</td><td><span className="status">In progress</span></td><td>Alex</td></tr>
          <tr><td>Review webhook</td><td><span className="status">Todo</span></td><td>Sam</td></tr>
        </tbody>
      </table>
    </main>
  );
}
