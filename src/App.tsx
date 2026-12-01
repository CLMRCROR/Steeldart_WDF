import { useRoute } from './router';
import HomePage from './pages/HomePage';
import TeamsPage from './pages/TeamsPage';
import TeamPage from './pages/TeamPage';
import MatchPage from './pages/MatchPage';
import BackupPage from './pages/BackupPage';
import StatsPage from './pages/StatsPage';

export default function App() {
  const [section, id, tab, sub] = useRoute();

  switch (section) {
    case 'squadre':
      return id ? <TeamPage id={id} /> : <TeamsPage />;
    case 'partita':
      return id ? <MatchPage id={id} tab={tab} sub={sub} /> : <HomePage />;
    case 'statistiche':
      return <StatsPage />;
    case 'backup':
      return <BackupPage />;
    default:
      return <HomePage />;
  }
}
