import { useRoute } from './router';
import HomePage from './pages/HomePage';
import TeamsPage from './pages/TeamsPage';
import TeamPage from './pages/TeamPage';
import MatchPage from './pages/MatchPage';
import ProfilePage from './pages/ProfilePage';
import RankingsPage from './pages/RankingsPage';
import ChampionshipsPage from './pages/ChampionshipsPage';
import ChampionshipPage from './pages/ChampionshipPage';

export default function App() {
  const [section, id, tab, sub] = useRoute();

  switch (section) {
    case 'squadre':
      return id ? <TeamPage id={id} /> : <TeamsPage />;
    case 'partita':
      return id ? <MatchPage id={id} tab={tab} sub={sub} /> : <HomePage />;
    case 'campionati':
      return id ? <ChampionshipPage id={id} /> : <ChampionshipsPage />;
    case 'classifiche':
    case 'statistiche':
      return <RankingsPage />;
    case 'profilo':
    case 'backup':
      return <ProfilePage />;
    default:
      return <HomePage />;
  }
}
