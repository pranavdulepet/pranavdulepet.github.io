import React from 'react';
import styled, { createGlobalStyle } from 'styled-components';

import pranav from './images/pranav-dulepet-nature-pfp-optimized.jpg';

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

  a {
    color: inherit;
  }

  ::selection {
    background: #ead9ce;
  }
`;

const Page = styled.main`
  width: min(calc(100% - 44px), 680px);
  min-height: 100vh;
  margin: 0 auto;
  padding: 76px 0 52px;

  @media (max-width: 560px) {
    width: min(calc(100% - 34px), 680px);
    padding-top: 46px;
  }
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

const LinkRow = styled.a`
  display: grid;
  grid-template-columns: 30px minmax(0, 1fr);
  gap: 18px;
  align-items: start;
  min-height: 62px;
  padding: 14px 0 15px;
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

  @media (max-width: 640px) {
    grid-template-columns: 30px minmax(0, 1fr);
    gap: 12px;
    min-height: 0;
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
    label: 'LLM forecasting for agentic tasks',
    note: 'Opportunity Forecasting for LLM Search Agents (preprint)',
    href: `${process.env.PUBLIC_URL}/papers/opportunity-forecasting-for-llm-search-agents-preprint.pdf`,
  },
  {
    label: 'FAST',
    note: 'factorizable attention for speeding up transformers',
    href: 'https://arxiv.org/abs/2402.07901',
  },
  {
    label: 'The Prompt Report',
    note: 'a survey of prompting techniques',
    href: 'https://arxiv.org/abs/2406.06608/',
  },
  {
    label: 'Capital One Tech',
    note: 'similarity search over graph embeddings',
    href: 'https://www.capitalone.com/tech/machine-learning/similarity-search-graph-embeddings/',
  },
  {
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

const ResearchSection = () => (
  <Section>
    <SectionHeader>
      <SectionTitle>research and writing</SectionTitle>
    </SectionHeader>
    <LinkList>
      {writingLinks.map((link, index) => (
        <LinkItem key={`${link.label}-${link.note}`}>
          <LinkRow href={link.href} target="_blank" rel="noopener noreferrer">
            <EntryNumber>{String(index + 1).padStart(2, '0')}</EntryNumber>
            <EntryText>
              <RowTitle className="row-title">{link.label}</RowTitle>
              <RowNote>{link.note}</RowNote>
            </EntryText>
          </LinkRow>
        </LinkItem>
      ))}
    </LinkList>
  </Section>
);

const Home = () => (
  <>
    <GlobalStyle />
    <Page>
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
          </InlineLink>, studied CS at{' '}
          <InlineLink href="https://www.cs.umd.edu/" target="_blank" rel="noopener noreferrer">
            Maryland
          </InlineLink>, and worked on AI and research engineering projects at{' '}
          <InlineLink href="https://www.datatecnica.com/" target="_blank" rel="noopener noreferrer">
            DataTecnica
          </InlineLink>, Apple, and Amazon Alexa.
        </Paragraph>
        <Paragraph>
          I care the most about building useful and reliable AI systems, agent decision making, and
          evaluation/explainability.
        </Paragraph>
        <Paragraph>
          Always down to chat and connect. Feel free to reach out through{' '}
          <InlineLink href="https://x.com/pdulepet" target="_blank" rel="noopener noreferrer">
            Twitter/X
          </InlineLink>,{' '}
          <InlineLink href="https://www.linkedin.com/in/pranavdulepet" target="_blank" rel="noopener noreferrer">
            LinkedIn
          </InlineLink>, or{' '}
          <InlineLink href="mailto:ps.dulepet@gmail.com">
            email
          </InlineLink>.
        </Paragraph>
      </Header>

      <ResearchSection />
      <Section>
        <SectionHeader><SectionTitle>selected builds</SectionTitle></SectionHeader>
        <ProjectList>
          {buildLinks.map(link => (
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
          {connectLinks.map(link => (
            <li key={link.href}>
              <InlineLink
                href={link.href}
                target={link.href.startsWith('mailto:') ? undefined : '_blank'}
                rel={link.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
              >{link.label}</InlineLink>
            </li>
          ))}
        </SocialList>
      </Section>

      <Footer>Updated November 2026.</Footer>
    </Page>
  </>
);

export default Home;
