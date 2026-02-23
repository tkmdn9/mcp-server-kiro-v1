import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { TicketListPage } from './ui/pages/TicketListPage';
import { ServerConfigPage } from './ui/pages/ServerConfigPage';
import { TicketDetailPage } from './ui/pages/TicketDetailPage';
import "./App.css";

function App() {
  return (
    <BrowserRouter>
      <div className="app">
        <nav className="nav">
          <Link to="/">Tickets</Link>
          <Link to="/servers">Servers</Link>
        </nav>
        
        <main className="main-content">
          <Routes>
            <Route path="/" element={<TicketListPage />} />
            <Route path="/servers" element={<ServerConfigPage />} />
            <Route path="/tickets/:id" element={<TicketDetailPage />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;
