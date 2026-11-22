import { STEPS, type StepId } from '../rules';
import { href } from '../router';
import { CharacterContext, useCharacterState } from '../store/useCharacter';
import StepBar from '../components/shared/StepBar';
import SummarySidebar from '../components/shared/SummarySidebar';
import SpeciesStep from '../components/steps/SpeciesStep';
import ClassStep from '../components/steps/ClassStep';
import AbilitiesStep from '../components/steps/AbilitiesStep';
import BackgroundStep from '../components/steps/BackgroundStep';
import FeatStep from '../components/steps/FeatStep';
import LevelsStep from '../components/steps/LevelsStep';
import PowersStep from '../components/steps/PowersStep';
import DetailsStep from '../components/steps/DetailsStep';
import NotFound from './NotFound';

const VIEWS: Record<StepId, () => JSX.Element> = {
  species: SpeciesStep,
  class: ClassStep,
  abilities: AbilitiesStep,
  background: BackgroundStep,
  feat: FeatStep,
  levels: LevelsStep,
  powers: PowersStep,
  details: DetailsStep,
};

export default function Builder({ id, step }: { id: string; step: StepId }) {
  const ctx = useCharacterState(id);
  if (!ctx) return <NotFound />;
  const View = VIEWS[step];
  const i = STEPS.findIndex((s) => s.id === step);
  const prev = STEPS[i - 1];
  const next = STEPS[i + 1];
  return (
    <CharacterContext.Provider value={ctx}>
      <div className="space-y-4">
        <StepBar current={step} />
        <div className="grid gap-4 lg:grid-cols-[1fr_18rem]">
          <div className="min-w-0 space-y-4">
            <View />
            <div className="flex justify-between gap-2">
              {prev ? (
                <a className="btn" href={href.build(id, prev.id)}>
                  ← {prev.label}
                </a>
              ) : (
                <span />
              )}
              {next ? (
                <a className="btn btn-primary" href={href.build(id, next.id)}>
                  {next.label} →
                </a>
              ) : (
                <a className="btn btn-primary" href={href.sheet(id)}>
                  Character sheet →
                </a>
              )}
            </div>
          </div>
          <div className="lg:sticky lg:top-4 lg:self-start">
            <SummarySidebar />
          </div>
        </div>
      </div>
    </CharacterContext.Provider>
  );
}
