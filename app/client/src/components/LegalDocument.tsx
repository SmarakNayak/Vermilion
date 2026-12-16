import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import theme from '../styles/theme';

type LegalDocumentProps = {
  /** Path of the plain-text document under /assets */
  src: string;
  /** The document's first line, shown as the page title */
  title: string;
  /** Lines shown as section headings */
  sectionHeaders: string[];
  /** Lines shown as subsection headings */
  subHeaders: string[];
  /** Line prefixes shown as metadata lines, e.g. 'Purpose:' */
  metaPrefixes?: string[];
};

// Renders a legal document (terms, privacy policy) from plain text: one element per line, styled by
// what the line is
export const LegalDocument = ({ src, title, sectionHeaders, subHeaders, metaPrefixes = [] }: LegalDocumentProps) => {
  const [content, setContent] = useState<string>('');

  useEffect(() => {
    fetch(src)
      .then(res => res.text())
      .then(text => setContent(text));
  }, [src]);

  const renderLine = (raw: string, i: number): React.ReactNode => {
    const line = raw.trim();
    if (!line) return null;
    if (i === 0 && line === title) return <PageTitle key={i}>{line}</PageTitle>;
    if (line.startsWith('Last updated:')) return <LastUpdated key={i}>{line}</LastUpdated>;
    if (sectionHeaders.includes(line)) return <SectionHeader key={i}>{line}</SectionHeader>;
    if (subHeaders.includes(line)) return <SubHeader key={i}>{line}</SubHeader>;
    if (metaPrefixes.some(prefix => line.startsWith(prefix))) return <MetaText key={i}>{line}</MetaText>;
    if (line.startsWith('-') || line.startsWith('•')) {
      return (
        <BulletItem key={i}>
          <BulletDot />
          <BulletText>{line.replace(/^[-•]\s*/, '')}</BulletText>
        </BulletItem>
      );
    }
    return <Paragraph key={i}>{line}</Paragraph>;
  };

  return (
    <MainContainer>
      <ContentContainer>
        {content ? content.split('\n').map(renderLine) : null}
      </ContentContainer>
    </MainContainer>
  );
};

const MainContainer = styled.div`
  width: 100%;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
`;

const ContentContainer = styled.div`
  width: calc(100% - 2rem);
  max-width: 48rem;
  padding: 1.5rem 1rem 3rem 1rem;
  display: flex;
  flex-direction: column;
  gap: 0;
`;

const PageTitle = styled.h1`
  font-family: ${theme.typography.fontFamilies.bold};
  font-size: 2rem;
  line-height: 2.5rem;
  color: ${theme.colors.text.primary};
  margin: 0 0 0.5rem 0;
`;

const LastUpdated = styled.p`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${theme.colors.text.secondary};
  margin: 0 0 1.5rem 0;
`;

const SectionHeader = styled.h2`
  font-family: ${theme.typography.fontFamilies.bold};
  font-size: 1.5rem;
  line-height: 2rem;
  color: ${theme.colors.text.primary};
  margin: 2rem 0 1rem 0;
`;

const SubHeader = styled.h3`
  font-family: ${theme.typography.fontFamilies.bold};
  font-size: 1.25rem;
  line-height: 1.75rem;
  color: ${theme.colors.text.primary};
  margin: 1.5rem 0 0.75rem 0;
`;

const MetaText = styled.p`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.625rem;
  color: ${theme.colors.text.primary};
  margin: 0 0 0.5rem 0;
`;

const Paragraph = styled.p`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.625rem;
  color: ${theme.colors.text.primary};
  margin: 0 0 1rem 0;
`;

const BulletItem = styled.div`
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  gap: 0.75rem;
  margin: 0 0 0.5rem 0;
`;

const BulletDot = styled.div`
  width: 0.5rem;
  height: 0.5rem;
  min-width: 0.5rem;
  border-radius: 50%;
  background-color: ${theme.colors.primary};
  margin-top: 0.5rem;
`;

const BulletText = styled.span`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.625rem;
  color: ${theme.colors.text.primary};
`;
