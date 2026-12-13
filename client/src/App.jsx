import { NavLink, Route, Routes } from 'react-router-dom';
import DecisionList from './pages/DecisionList.jsx';
import DecisionDetail from './pages/DecisionDetail.jsx';
import DecisionEditor from './pages/DecisionEditor.jsx';
import Timeline from './pages/Timeline.jsx';

export default function App() {
  return (
    <>
      <header className="topbar">
        <div className="container topbar-inner">
          <NavLink to="/" className="brand">◆ DecisionLog</NavLink>
          <nav>
            <NavLink to="/" end>Decisions</NavLink>
            <NavLink to="/timeline">Timeline</NavLink>
            <NavLink to="/new" className="btn small primary">+ New decision</NavLink>
          </nav>
        </div>
      </header>
      <main className="container">
        <Routes>
          <Route path="/" element={<DecisionList />} />
          <Route path="/new" element={<DecisionEditor />} />
          <Route path="/decisions/:id" element={<DecisionDetail />} />
          <Route path="/decisions/:id/edit" element={<DecisionEditor />} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="*" element={<p className="empty">Page not found.</p>} />
        </Routes>
      </main>
    </>
  );
}
