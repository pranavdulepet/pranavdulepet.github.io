import React, { useEffect, useRef, useState } from 'react';
import styled, { createGlobalStyle } from 'styled-components';

import pranav from './images/pranav-dulepet-nature-pfp-optimized.jpg';
import { ForecastPlate, FastPlate, NeuralBridgeMount } from './components/InteractivePlates';

const GlobalStyle = createGlobalStyle`
  * {
    box-sizing: border-box;
  }

  :root {
    --page-bg: #f0eee6;
    --ink: #181611;
    --muted: #696257;
    --soft: #81786a;
    --line: rgba(72, 58, 39, 0.18);
    --accent: #7d392f;
    --slate: #2c5f7c;
    --font-serif: "Source Serif 4", Georgia, "Times New Roman", serif;
  }

  html {
    background: var(--page-bg);
  }

  body {
    margin: 0;
    background: var(--page-bg);
    color: var(--ink);
    font-family: var(--font-serif);
    font-size: 16px;
    line-height: 1.62;
    -webkit-font-smoothing: antialiased;
    -moz-osx-font-smoothing: grayscale;
    text-rendering: optimizeLegibility;
  }

  body.relearning .site-page-wrap {
    opacity: 0.05;
    pointer-events: none;
  }

  a {
    color: inherit;
  }

  ::selection {
    background: #ead9ce;
  }

  .quiet-link {
    appearance: none;
    background: none;
    border: none;
    padding: 0;
    font-family: inherit;
    font-size: inherit;
    font-style: italic;
    color: var(--soft);
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: rgba(125, 57, 47, 0.28);
    text-underline-offset: 3px;
    transition: color 0.15s ease, text-decoration-color 0.15s ease;
  }

  .quiet-link:hover,
  .quiet-link.active {
    color: var(--accent);
    text-decoration-color: var(--accent);
  }

  .sep {
    color: rgba(129, 120, 106, 0.55);
    margin: 0 5px;
  }

  .scrub {
    display: inline-block;
    color: var(--accent);
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    border-bottom: 1.5px dotted rgba(125, 57, 47, 0.55);
    cursor: ew-resize;
    user-select: none;
    -webkit-user-select: none;
    padding: 0 2px;
    border-radius: 2px;
    transition: background 0.14s ease;
  }

  .scrub:hover,
  .scrub:focus-visible,
  .scrub.scrubbing {
    background: rgba(125, 57, 47, 0.09);
    outline: none;
  }

  .plate {
    margin: 2px 0 20px 48px;
    padding: 10px 8px 6px;
    background: rgba(240, 238, 230, 0.78);
    border: none;
    border-radius: 4px;
  }

  @media (max-width: 560px) {
    .plate {
      margin-left: 0;
    }
  }

  .plate-canvas {
    width: 100%;
    display: block;
    background: transparent;
    border: none;
  }

  .plate-caption {
    margin: 8px 0 0;
    font-size: 14px;
    line-height: 1.55;
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  .plate-caption strong {
    color: var(--ink);
    font-weight: 600;
  }

  .plate-caption .sl {
    color: var(--slate);
    font-weight: 600;
  }

  .plate-caption .acc {
    color: var(--accent);
    font-weight: 600;
  }

  .plate-sub {
    margin-top: 4px;
    font-size: 12px;
    font-style: italic;
    color: var(--soft);
    display: flex;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
  }

  .colophon-plate {
    margin-top: 22px;
    padding: 8px 0 6px;
    background: rgba(240, 238, 230, 0.78);
    border: none;
    border-radius: 4px;
  }

  .feathered-canvas {
    width: 100%;
    display: block;
    background: transparent;
    border: none;
    touch-action: none;
    -webkit-mask-image:
      linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%),
      linear-gradient(to bottom, transparent 0%, #000 9%, #000 91%, transparent 100%);
    -webkit-mask-composite: source-in;
    mask-image:
      linear-gradient(to right, transparent 0%, #000 7%, #000 93%, transparent 100%),
      linear-gradient(to bottom, transparent 0%, #000 9%, #000 91%, transparent 100%);
    mask-composite: intersect;
  }

  .feathered-canvas.drawing {
    cursor: crosshair;
  }

  .neural-caption {
    margin-top: 8px;
    font-size: 13px;
    font-style: italic;
    color: var(--muted);
    text-align: center;
  }

  .neural-line {
    margin-top: 10px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px 16px;
    flex-wrap: wrap;
    font-size: 12.5px;
    color: var(--soft);
    font-variant-numeric: tabular-nums;
  }

  .neural-meta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .neural-meta strong {
    color: var(--muted);
    font-weight: 600;
  }

  .mini-spark {
    width: 44px;
    height: 12px;
    display: inline-block;
    vertical-align: middle;
  }

  .neural-controls {
    display: inline-flex;
    align-items: center;
    gap: 0;
    flex-wrap: wrap;
  }

  .relearn-overlay {
    position: fixed;
    inset: 0;
    z-index: 900;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 28px 24px 36px;
    background: rgba(240, 238, 230, 0.90);
    backdrop-filter: blur(4px);
    -webkit-backdrop-filter: blur(4px);
  }

  .relearn-stage {
    width: min(860px, calc(100vw - 40px));
    max-height: calc(100vh - 120px);
    display: flex;
    flex-direction: column;
    align-items: center;
  }

  .relearn-stage .feathered-canvas {
    width: 100%;
    max-height: calc(100vh - 165px);
    object-fit: contain;
  }

  .relearn-overlay .neural-line {
    width: min(760px, 100%);
    justify-content: center;
    gap: 8px 20px;
    margin-top: 14px;
  }
`;

const Page = styled.main`
  width: min(calc(100% - 44px), 680px);
  min-height: 100vh;
  margin: 0 auto;
  padding: 54px 0 52px;
  transition: opacity 0.45s ease;

  @media (max-width: 560px) {
    width: min(calc(100% - 34px), 680px);
    padding-top: 38px;
  }
`;

const TopNote = styled.div`
  display: flex;
  justify-content: flex-end;
  align-items: baseline;
  font-size: 13px;
  font-style: italic;
  color: var(--soft);
  margin-bottom: 18px;
`;

const Header = styled.header`
  &::after {
    content: '';
    display: block;
    clear: both;
  }
`;

const Photo = styled.img`
  width: 112px;
  height: 112px;
  float: right;
  margin: 5px 0 18px 28px;
  border-radius: 2px;
  object-fit: cover;
  display: block;

  @media (max-width: 560px) {
    float: none;
    margin: 0 0 22px;
  }
`;

const Name = styled.h1`
  margin: 0 0 18px;
  font-size: clamp(34px, 6vw, 50px);
  line-height: 1.1;
  font-weight: 500;
  letter-spacing: 0;
`;

const Paragraph = styled.p`
  margin: 0 0 18px;
  max-width: 680px;
`;

const InlineLink = styled.a`
  text-decoration-thickness: 1px;
  text-decoration-color: rgba(125, 57, 47, 0.34);
  text-underline-offset: 3px;

  &:hover {
    color: var(--accent);
    text-decoration-color: currentColor;
  }
`;

const Section = styled.section`
  margin-top: 46px;
`;

const SectionHeader = styled.div`
  margin: 0 0 12px;
`;

const SectionTitle = styled.h2`
  margin: 0;
  color: var(--muted);
  font-family: inherit;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0;
  text-transform: lowercase;
`;

const LinkList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;
`;

const LinkItem = styled.li`
  border-bottom: 1px solid var(--line);
`;

const LinkRowShell = styled.div`
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
  min-height: 62px;
  padding: 14px 0 15px;

  @media (max-width: 640px) {
    gap: 12px;
    min-height: 0;
  }
`;

const LinkAnchor = styled.a`
  text-decoration: none;

  &:hover .row-title,
  &:focus-visible .row-title {
    color: var(--accent);
    text-decoration: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
  }

  &:focus-visible {
    outline: 1px solid var(--accent);
    outline-offset: 4px;
  }
`;

const EntryNumber = styled.span`
  color: var(--soft);
  font-size: 13px;
  font-variant-numeric: tabular-nums;
  line-height: 1.55;
`;

const EntryText = styled.span`
  display: block;
`;

const RowTitle = styled.span`
  display: block;
  color: var(--ink);
  font-size: 17px;
  font-weight: 650;
  line-height: 1.25;
`;

const RowNote = styled.span`
  display: block;
  margin-top: 3px;
  color: var(--soft);
  line-height: 1.4;

  @media (max-width: 640px) {
    margin-top: 2px;
  }
`;

const ProjectList = styled.ul`
  list-style: none;
  margin: 0;
  padding: 0;

  li + li {
    margin-top: 12px;
  }
`;

const ProjectNote = styled.span`
  color: var(--soft);
`;

const SocialList = styled.ul`
  display: flex;
  flex-wrap: wrap;
  gap: 10px 24px;
  list-style: none;
  margin: 0;
  padding: 0;
`;

const Footer = styled.footer`
  margin-top: 34px;
  color: var(--soft);
  font-size: 14px;
`;

const writingLinks = [
  {
    id: 'forecast',
    label: 'LLM forecasting for agentic tasks',
    note: 'Opportunity Forecasting for LLM Search Agents (preprint)',
    href: `${process.env.PUBLIC_URL}/papers/opportunity-forecasting-for-llm-search-agents-preprint.pdf`,
    interactive: true,
  },
  {
    id: 'fast',
    label: 'FAST',
    note: 'factorizable attention for speeding up transformers',
    href: 'https://arxiv.org/abs/2402.07901',
    interactive: true,
  },
  {
    id: 'prompt-report',
    label: 'The Prompt Report',
    note: 'a survey of prompting techniques',
    href: 'https://arxiv.org/abs/2406.06608/',
  },
  {
    id: 'capone',
    label: 'Capital One Tech',
    note: 'similarity search over graph embeddings',
    href: 'https://www.capitalone.com/tech/machine-learning/similarity-search-graph-embeddings/',
  },
  {
    id: 'medium',
    label: 'Medium',
    note: 'AI safety, alignment, engineering, and policy notes + industry work',
    href: 'https://medium.com/@pdulepet',
  },
];

const buildLinks = [
  {
    label: 'Beside',
    note: 'personal, local-first macOS assistant',
    href: 'https://pranavdulepet.github.io/beside/',
  },
  {
    label: 'Synopsis AI',
    note: 'literature review assistant',
    href: 'https://github.com/pranavdulepet/research-assistant',
  },
  {
    label: 'agora.',
    note: 'AI meal planning',
    href: 'https://www.agoraai.app/',
  },
  {
    label: 'LegalAI',
    note: 'legal-document NLP and search',
    href: 'https://github.com/pranavdulepet/legalai',
  },
  {
    label: 'CollegeRO',
    note: 'research opportunity iOS app',
    href: 'https://apps.apple.com/us/app/college-ro/id1577113429',
  },
];

const connectLinks = [
  {
    label: 'github',
    note: 'code and prototypes',
    href: 'https://github.com/pranavdulepet',
  },
  {
    label: 'linkedin',
    note: 'work history',
    href: 'https://www.linkedin.com/in/pranavdulepet',
  },
  {
    label: 'twitter / X',
    note: '@pdulepet',
    href: 'https://x.com/pdulepet',
  },
  {
    label: 'email',
    note: 'ps.dulepet@gmail.com',
    href: 'mailto:ps.dulepet@gmail.com',
  },
];

const Home = () => {
  const [forecastOpen, setForecastOpen] = useState(false);
  const [fastOpen, setFastOpen] = useState(false);
  const [inlineNeuralOpen, setInlineNeuralOpen] = useState(false);
  const [overlayOpen, setOverlayOpen] = useState(false);
  const colophonRef = useRef(null);

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get('open');
    if (param === 'all') {
      setForecastOpen(true);
      setFastOpen(true);
      setInlineNeuralOpen(true);
    } else if (param === 'relearn') {
      setOverlayOpen(true);
    }
  }, []);

  useEffect(() => {
    document.body.classList.toggle('relearning', overlayOpen);
    return () => document.body.classList.remove('relearning');
  }, [overlayOpen]);

  useEffect(() => {
    if (!overlayOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOverlayOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [overlayOpen]);

  const openOverlay = () => {
    setInlineNeuralOpen(false);
    setOverlayOpen(true);
  };

  const toggleInline = () => {
    setOverlayOpen(false);
    setInlineNeuralOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          if (colophonRef.current) {
            colophonRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
          }
        }, 120);
      }
      return next;
    });
  };

  return (
    <>
      <GlobalStyle />
      <Page className="site-page-wrap">
        <TopNote>
          <span>neural net</span>
          <span className="sep">·</span>
          <button type="button" className={`quiet-link${overlayOpen ? ' active' : ''}`} onClick={openOverlay}>
            paint live
          </button>
        </TopNote>

        <Header>
          <Photo src={pranav} alt="Pranav Dulepet" />
          <Name>Pranav Dulepet</Name>
          <Paragraph>
            I work on applied AI at{' '}
            <InlineLink href="https://www.greenboard.com/" target="_blank" rel="noopener noreferrer">
              Greenboard
            </InlineLink>{' '}
            in New York City.
          </Paragraph>
          <Paragraph>
            Before that, I finished an M.S. in Computer Science at{' '}
            <InlineLink href="https://www.clsp.jhu.edu/" target="_blank" rel="noopener noreferrer">
              Johns Hopkins CLSP
            </InlineLink>
            , studied CS at{' '}
            <InlineLink href="https://www.cs.umd.edu/" target="_blank" rel="noopener noreferrer">
              Maryland
            </InlineLink>
            , and worked on AI and research engineering projects at{' '}
            <InlineLink href="https://www.datatecnica.com/" target="_blank" rel="noopener noreferrer">
              DataTecnica
            </InlineLink>
            , Apple, and Amazon Alexa.
          </Paragraph>
          <Paragraph>
            I care the most about building useful and reliable AI systems, agent decision making, and
            evaluation/explainability.
          </Paragraph>
          <Paragraph>
            Always down to chat and connect. Feel free to reach out through{' '}
            <InlineLink href="https://x.com/pdulepet" target="_blank" rel="noopener noreferrer">
              Twitter/X
            </InlineLink>
            ,{' '}
            <InlineLink href="https://www.linkedin.com/in/pranavdulepet" target="_blank" rel="noopener noreferrer">
              LinkedIn
            </InlineLink>
            , or{' '}
            <InlineLink href="mailto:ps.dulepet@gmail.com">
              email
            </InlineLink>
            .
          </Paragraph>
        </Header>

        <Section>
          <SectionHeader>
            <SectionTitle>research and writing</SectionTitle>
          </SectionHeader>
          <LinkList>
            {writingLinks.map((link, index) => {
              const isOpen = link.id === 'forecast' ? forecastOpen : link.id === 'fast' ? fastOpen : false;
              const toggle = link.id === 'forecast'
                ? () => setForecastOpen((v) => !v)
                : link.id === 'fast'
                  ? () => setFastOpen((v) => !v)
                  : null;

              return (
                <LinkItem key={`${link.label}-${link.note}`}>
                  <LinkRowShell>
                    <EntryNumber>{String(index + 1).padStart(2, '0')}</EntryNumber>
                    <EntryText>
                      <LinkAnchor href={link.href} target="_blank" rel="noopener noreferrer">
                        <RowTitle className="row-title">{link.label}</RowTitle>
                      </LinkAnchor>
                      <RowNote>
                        <LinkAnchor href={link.href} target="_blank" rel="noopener noreferrer">
                          {link.note}
                        </LinkAnchor>
                        {link.interactive && toggle && (
                          <>
                            <span className="sep">·</span>
                            <button
                              type="button"
                              className={`quiet-link${isOpen ? ' active' : ''}`}
                              aria-expanded={isOpen}
                              onClick={toggle}
                            >
                              {isOpen ? 'hide' : 'interactive'}
                            </button>
                          </>
                        )}
                      </RowNote>
                    </EntryText>
                  </LinkRowShell>
                  {link.id === 'forecast' && forecastOpen && <ForecastPlate />}
                  {link.id === 'fast' && fastOpen && <FastPlate />}
                </LinkItem>
              );
            })}
          </LinkList>
        </Section>

        <Section>
          <SectionHeader><SectionTitle>selected builds</SectionTitle></SectionHeader>
          <ProjectList>
            {buildLinks.map((link) => (
              <li key={link.href}>
                <InlineLink href={link.href} target="_blank" rel="noopener noreferrer">{link.label}</InlineLink>
                <ProjectNote> — {link.note}</ProjectNote>
              </li>
            ))}
          </ProjectList>
        </Section>

        <Section>
          <SectionHeader><SectionTitle>connect</SectionTitle></SectionHeader>
          <SocialList>
            {connectLinks.map((link) => (
              <li key={link.href}>
                <InlineLink
                  href={link.href}
                  target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                  rel={link.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
                >
                  {link.label}
                </InlineLink>
              </li>
            ))}
          </SocialList>
        </Section>

        <Footer>
          <div>
            Updated December 2026.
            <span className="sep">·</span>
            neural net:{' '}
            <button type="button" className={`quiet-link${overlayOpen ? ' active' : ''}`} onClick={openOverlay}>
              overlay
            </button>
            <span className="sep">·</span>
            <button
              type="button"
              className={`quiet-link${inlineNeuralOpen ? ' active' : ''}`}
              aria-expanded={inlineNeuralOpen}
              onClick={toggleInline}
            >
              inline
            </button>
          </div>
          {inlineNeuralOpen && (
            <div className="colophon-plate" ref={colophonRef}>
              <NeuralBridgeMount mode="colophon" />
            </div>
          )}
        </Footer>
      </Page>

      {overlayOpen && (
        <div
          className="relearn-overlay"
          role="dialog"
          aria-label="Live neural net reconstructing the Golden Gate Bridge"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOverlayOpen(false);
          }}
        >
          <div className="relearn-stage">
            <NeuralBridgeMount mode="relearn" onClose={() => setOverlayOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
};

export default Home;
