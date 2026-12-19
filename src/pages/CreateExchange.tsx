import { useNavigate } from 'react-router-dom';
import { CreateExchangeWizard } from '../components/forms/CreateExchangeWizard';
import { SceneCanvas } from '../components/three/SceneCanvas';
import { Button } from '../components/ui/button';

export default function CreateExchange() {
  const navigate = useNavigate();

  return (
    <div className="relative min-h-[calc(100vh-65px)] py-8">
      <SceneCanvas />
      <div className="mx-auto max-w-4xl space-y-4 px-4">
        <CreateExchangeWizard />
        <div className="text-center">
          <Button variant="ghost" onClick={() => navigate('/dashboard')}>
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
}
