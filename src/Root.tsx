import React from 'react';
import { Composition } from 'remotion';
import { Quiz, QuizProps, quizDuration, FPS } from './Quiz';
import { Premium, PremiumProps, premiumDuration, P_FPS } from './Premium';
import sample from '../quizzes/sample.json';
import premiumSample from '../quizzes/premium-sample.json';

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Premium"
      component={Premium}
      width={1080}
      height={1920}
      fps={P_FPS}
      durationInFrames={premiumDuration(premiumSample as PremiumProps)}
      defaultProps={premiumSample as PremiumProps}
      calculateMetadata={({ props }) => ({ durationInFrames: premiumDuration(props as PremiumProps) })}
    />
    <Composition
      id="Quiz"
      component={Quiz}
      width={1080}
      height={1920}
      fps={FPS}
      durationInFrames={quizDuration(sample as QuizProps)}
      defaultProps={sample as QuizProps}
      calculateMetadata={({ props }) => ({ durationInFrames: quizDuration(props as QuizProps) })}
    />
  </>
);
