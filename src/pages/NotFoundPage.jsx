import { Link } from 'react-router-dom';
import { PageContainer } from '../shared/components';
import './pages.css';

export function NotFoundPage() { return <PageContainer className="page"><h1>Page not found</h1><p>The address does not match a DevAtlas page.</p><Link to="/">Return home</Link></PageContainer>; }
