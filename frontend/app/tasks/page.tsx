export default function TasksPage() {
  return (
    <main className="main">
      <h1>Tasks</h1>
      <table className="table">
        <thead><tr><th>Task</th><th>Assignee</th><th>Status</th><th>Version</th></tr></thead>
        <tbody><tr><td>Prepare release</td><td>Demo Member</td><td><span className="status">Todo</span></td><td>1</td></tr></tbody>
      </table>
    </main>
  );
}
