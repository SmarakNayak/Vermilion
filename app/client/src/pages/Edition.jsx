import { useLoaderData } from "react-router";
import { usePagedRows } from "../hooks/usePagedRows";
import { edition as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute;

import React from 'react';
import { useParams, Link } from 'react-router-dom';
import styled from 'styled-components';
import PageContainer from '../components/layout/PageContainer';
import InfiniteScroll from 'react-infinite-scroll-component';
import Tag from '../components/Tag';
import CopyTag from '../components/CopyTag';
import { addCommas, formatAddress } from '../utils/format';
import theme from '../styles/theme';
import Spinner from '../components/Spinner';

const Edition = () => {
  let { sha256 } = useParams();
  const { items: editions, hasMore, fetchData, failed } = usePagedRows();
  const firstEdition = useLoaderData().firstEdition ?? editions[0].number;
  const editionCount = editions[0].total;

  return (
    <PageContainer>
      <HeaderContainer>
        <MainContentStack>
          <BackButtonContainer>
            <UnstyledLink to={`/inscription/${firstEdition}`}>
              <LinkButton isLink={true}>Back to Inscription page</LinkButton>
            </UnstyledLink>
          </BackButtonContainer>
          <PageText>Editions of {addCommas(firstEdition)}</PageText>
        </MainContentStack>
      </HeaderContainer>
      <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
        <Tag isLarge={true} value={addCommas(editionCount)} category={'Editions'} />
        <CopyTag isLarge={true} value={formatAddress(sha256)} category={'SHA256'} copy={sha256} />
      </RowContainer>
      <Divider></Divider>
      <TableContainer>
        <DivTable>
          <DivRow header>
            <DivCell header>Edition #</DivCell>
            <DivCell header>Inscription #</DivCell>
            <DivCell header>Inscription ID</DivCell>
          </DivRow>
          <GalleryContainer>
            <StyledInfiniteScroll
              dataLength={editions?.length}
              next={fetchData}
              hasMore={hasMore}
              loader={
                <LoaderContainer>
                  <Spinner />
                </LoaderContainer>
              }
              scrollThreshold="80%"
            >
              {editions.map((edition, index) => (
                <UnstyledLink key={edition.number} to={'/inscription/' + edition.number}>
                  <DivRow key={index}>
                    <DivCell>{edition.edition}</DivCell>
                    <DivCell>{addCommas(edition.number)}</DivCell>
                    <DivCell>{formatAddress(edition.id)}</DivCell>
                  </DivRow>
                </UnstyledLink>
              ))}
          </StyledInfiniteScroll>
          {failed && <p>Could not load more editions.</p>}
        </GalleryContainer>
        </DivTable>
      </TableContainer>
    </PageContainer>
  )
}

const HeaderContainer = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: space-between;
  width: 100%;

  @media (max-width: 864px) {
    flex-direction: column;
    align-items: flex-start;
    gap: 1.5rem;
  }
`;

const MainContentStack = styled.div`
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  max-width: calc(100% - 10.5rem);
  gap: .5rem;

  @media (max-width: 864px) {
    max-width: 100%;
  }
`;

const BackButtonContainer = styled.div`
  display: flex;
  align-items: center;
`;

const UnstyledLink = styled(Link)`
  color: unset;
  text-decoration: unset;
  display: flex;
  align-items: center;
  height: auto; // This allows the height to be determined by its content
`;

const LinkButton = styled.span` 
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: .875rem;
  border: none;
  margin: 0;
  padding: 0;
  color: ${theme.colors.text.secondary};
  transition: all 200ms ease;
  transform-origin: center center;
  display: inline-block;
  white-space: nowrap; // Prevents wrapping

  &:hover {
    color: ${theme.colors.text.primary};};
  }
`;

const RowContainer = styled.div`
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  width: 100%;
`;

const GalleryContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
`;

const PageText = styled.h1`
    font-family: ${theme.typography.fontFamilies.bold};
    font-size: 1.5rem;
    margin: 0;
`;

const Divider = styled.div`
  width: 100%;
  border-bottom: 1px solid ${theme.colors.border};
`;

const FilterButton = styled.button`
  height: 3rem;
  width: 3rem;
  border-radius: 1.5rem;
  border: none;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  gap: .5rem;
  background-color: ${theme.colors.background.pr};
  transition: all 200ms ease;
  transform-origin: center center;

  &:hover {
    background-color: ${theme.colors.border};
  }

  &:active {
    transform: scale(0.96);
  }
`;

const VisibilityButton = styled(FilterButton)``;

const LoadingText = styled.p`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  color: ${theme.colors.text.secondary};
  text-align: center;
`;

const StyledInfiniteScroll = styled(InfiniteScroll)`
  overflow: hidden !important;
  width: 100%;
`;

const ImageContainer = styled.img`
  max-width: 4rem;
  max-height: 4rem;
  width: auto;
  height: auto;
  image-rendering: pixelated;
  object-fit: contain;
  aspect-ratio: 1/1;
  image-rendering: pixelated;
`;

const SvgContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  max-width: 4rem;
  width: auto;
  height: auto;
  image-rendering: pixelated;
`;

const TextContainer = styled.p`
  max-width: 4rem;
  max-height: 4rem;
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: .75rem;
  color: ${theme.colors.text.primary};
  margin: 0;
  object-fit: contain;
  aspect-ratio: 1/1;
  overflow: hidden;
  overflow-y: hidden;
  text-wrap: wrap;
  white-space-collapse: preserve;
  border: 2px solid ${theme.colors.background.primary};
`

const HtmlContainer = styled.div`
  max-width: 4rem;
  max-height: 4rem;
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: .75rem;
  color: ${theme.colors.text.primary};
  margin: 0;
  object-fit: contain;
  aspect-ratio: 1/1;
  overflow: hidden;
  overflow-y: hidden;
  text-wrap: wrap;
  white-space-collapse: preserve;
  border: 2px solid ${theme.colors.background.primary};
`

const StyledIframe = styled.iframe`
  border: none;
  //flex: 0 100%;
  //flex-grow: 1;
  width: 100%;
  resize: both;
  aspect-ratio: 1/1;
`

const Container = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
`;

const BlockText = styled.p`
  font-family: Relative Trial Bold;
  font-size: 1.5rem;
  margin: 0;
`;

const InfoButton = styled.button`
  border-radius: 1.5rem;
  border: none;
  padding: .5rem 1rem;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: ${props => props.isButton ? 'pointer' : 'default'};
  gap: .5rem;
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: .875rem;
  color: ${theme.colors.text.primary};  
  text-wrap: nowrap;
  background-color:${theme.colors.background.primary};
  transition: all 200ms ease;
  transform-origin: center center;

  &:hover {
    background-color: ${theme.colors.border};
  }

  &:active {
    transform: scale(0.96);
  }
`;

const TableContainer = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  flex; 1;
  gap: 1.5rem;
`;

const DivTable = styled.div`
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
`;

const DivRow = styled.div`
  display: flex;
  flex-direction: row;
  width: calc(100% - 3rem);
  border-radius: .5rem;
  padding: ${props => props.header ? '0 1.5rem' : '1rem 1.5rem'};
  background-color: ${props => props.header ? 'transparent' : 'transparent'};
  cursor: ${props => props.header ? 'default' : 'pointer'};
  transition: all 200ms ease;
  transform-origin: center center;

  &:hover {
    background-color: ${props => props.header ? '#transparent' : theme.colors.background.primary};
  }
  &:not(:last-child) {
    margin-bottom: 0.5rem;
  }
`;

const DivCell = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem;
  flex: 1;
  margin: 0;
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: ${props => props.header ? '.875rem' : '1rem'};
  color: ${props => props.header ? theme.colors.text.secondary : theme.colors.text.primary};
  &:nth-child(1) {
    justify-content: flex-start;
  }

  @media (max-width: 630px) {
    &:last-child {
      display: none;
    }
  }
`;

const LoaderContainer = styled.div`
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  padding-top: 0.5rem;
`;


export default Edition;
