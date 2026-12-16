import React from 'react';
import { Composition } from 'remotion';
import { Quiz, QuizProps, quizDuration, FPS } from './Quiz';
import { Premium, PremiumProps, premiumDuration, P_FPS } from './Premium';
import sample from '../quizzes/sample.json';
import premiumSample from '../quizzes/premium-sample.json';
import { GuessCountry, GCProps, gcDuration, GC_FPS } from './GuessCountry';
import gcSample from '../quizzes/guess-country-sample.json';
import { Story, StoryProps, storyDuration, ST_FPS } from './Story';
import { Film, FilmProps, filmDuration, FILM_FPS } from './Film';

const filmPlaceholder: FilmProps = { title: 'SAMPLE', scenes: [{ narration: 'Sample line.', image: 'gen/sample/s0.jpg', audio: 'gen/sample/s0.wav', duration: 2 }] };

const storyPlaceholder: StoryProps = {
  series: 'SAMPLE',
  music: 'music/cinematic-188.mp3',
  musicStart: 18,
  scenes: [{ narration: 'Sample line.', image: 'gen/sample/s0.jpg', audio: 'gen/sample/s0.wav', duration: 2 }],
};

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="Film"
      component={Film}
      width={1920}
      height={1080}
      fps={FILM_FPS}
      durationInFrames={filmDuration(filmPlaceholder)}
      defaultProps={filmPlaceholder}
      calculateMetadata={({ props }) => ({ durationInFrames: filmDuration(props as FilmProps) })}
    />
    <Composition
      id="Story"
      component={Story}
      width={1080}
      height={1920}
      fps={ST_FPS}
      durationInFrames={storyDuration(storyPlaceholder)}
      defaultProps={storyPlaceholder}
      calculateMetadata={({ props }) => ({ durationInFrames: storyDuration(props as StoryProps) })}
    />
    <Composition
      id="GuessCountry"
      component={GuessCountry}
      width={1080}
      height={1920}
      fps={GC_FPS}
      durationInFrames={gcDuration(gcSample as unknown as GCProps)}
      defaultProps={gcSample as unknown as GCProps}
      calculateMetadata={({ props }) => ({ durationInFrames: gcDuration(props as GCProps) })}
    />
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
