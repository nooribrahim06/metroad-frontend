// Preserved original learning exercise written by the user.
import { Link } from 'react-router-dom';
import { ArrowRight, Compass } from 'lucide-react';
import { Card, PageContainer, Button,Badge } from '../shared/components';
import {useState} from 'react';
import './pages.css';

export function LearningPlaygroundPage() {

  const name ="dev atlas";
  function hanlestart(){
    setHasStarted(true);
  }
  const [hasStarted, setHasStarted] = useState(false);

  return <PageContainer className="page hero">
    <p className="eyebrow"><Compass aria-hidden="true" size={16} /> Frontend foundation</p>
    <h1>welcome to {name}.</h1>
    <p>This temporary page confirms that React, routing, global styles, and the shared layout are working. Product features begin after the foundation is approved.</p>
    <Card elevated={true} ><h2>What is ready first?</h2><p>Reusable UI components, a central app structure, and a safe place to test visual states.</p><Link className="button button--primary" to="/showcase"><ArrowRight aria-hidden="true" size={18} />Open component showcase</Link></Card>
    <Card  >
      <h2>my learning </h2>
      <p>iam learning react </p>
      <Button onClick={hanlestart} disabled={hasStarted} >click</Button>
      <p>
  {hasStarted
    ? 'Your learning journey has started!'
    : 'Press the button to begin.'}
</p>
      <Button variant="secondary"
  onClick={() => setHasStarted(false)}
  disabled={!hasStarted}>  Reset</Button>
  <Badge tone={hasStarted ? 'information' : 'neutral'}>
  {hasStarted ? 'In progress' : 'Not started'}
</Badge>
    </Card>
  </PageContainer>;
}
