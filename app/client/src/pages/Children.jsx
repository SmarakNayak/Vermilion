import { useLoaderData } from "react-router";
import { useGridApi } from "../hooks/usePagedRows";
import { related as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute(true);

import React, { useState } from 'react';
import styled from 'styled-components';
import { useParams, Link } from "react-router-dom";
import { theme } from '../styles/theme';

// import components
import PageContainer from '../components/layout/PageContainer';
import {
  HeaderContainer,
  MainContentStack,
  DetailsStack,
  RowContainer,
  GalleryContainer,
  ImageContainer,
  HorizontalDivider,
} from '../components/grid/Layout';
import GridControls from '../components/grid/GridControls';
import MainText from '../components/common/text/MainText';
import InfoText from '../components/common/text/InfoText';
import Stack from '../components/Stack';
import FilterMenu from '../components/FilterMenu';
import GalleryInfiniteScroll from '../components/GalleryInfiniteScroll';
import InscriptionIcon from '../components/InscriptionIcon';
import Tag from '../components/Tag';

// import icons
import { ChevronDownSmallIcon, GalleryIcon } from '../components/common/Icon';

// import utils
import { 
  addCommas, 
  formatAddress,
  formatSatsString, 
  formatTimestampMs, 
  shortenBytesString,
  shortenDate 
} from '../utils/format';
import { ChevronRightSmallIcon } from '../components/common/Icon/icons/ChevronRightSmallIcon';

const Children = () => {
  let { number } = useParams();
  const [metadataVisibility, setMetadataVisibility] = useState(false);
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [filterVisibility, setFilterVisibility] = useState(false);
  const [zoomGrid, setZoomGrid] = useState(true);
  
  const [selectedSortOption, setSelectedSortOption] = useState('newest');
  const [selectedFilterOptions, setSelectedFilterOptions] = useState({"Content Type": [], "Satributes": [], "Charms":[]});
  const baseApi = useGridApi(selectedSortOption, selectedFilterOptions);
  const { metadata } = useLoaderData();


  const toggleNumberVisibility = () => {
    setNumberVisibility(!numberVisibility);
  };

  const toggleFilterVisibility = () => {
    setFilterVisibility(!filterVisibility);
  };

  const toggleGridType = () => {
    setZoomGrid(!zoomGrid);
  };

  const handleSortOptionChange = (option) => {
    setSelectedSortOption(option);
  };

  const handleFilterOptionsChange = (filterOptions) => {
    setSelectedFilterOptions(filterOptions);
  };


  return (
    <PageContainer>
      <HeaderContainer>
        <MainContentStack>
          <InfoText>Children</InfoText>
          <DetailsStack>
            <ImageContainer>
              <InscriptionIcon endpoint={"/bun/rendered_content_number/"+number} useBlockIconDefault={false} size={'8rem'} />
            </ImageContainer>
            <Stack gap={'.5rem'}>
              <MainText as="h1">Children of {addCommas(number)}</MainText>
            </Stack>
          </DetailsStack>
        </MainContentStack>
      </HeaderContainer>
      {(metadata?.on_chain_metadata && Object.keys(metadata.on_chain_metadata).length > 0) && (
        <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
          <MetadataButton onClick={() => setMetadataVisibility(!metadataVisibility)}>
            {metadataVisibility ? <ChevronDownSmallIcon size={'1.25rem'} /> : <ChevronRightSmallIcon size={'1.25rem'} />}
            Onchain Metadata
          </MetadataButton>
          {metadataVisibility && (
            <MetadataContainer>
              <BorderedTagSection />
              <TextContainer>
                {typeof metadata?.on_chain_metadata === 'string' ? (
                  <MetadataValue>{metadata.on_chain_metadata}</MetadataValue>
                ) : (
                  Object.entries(metadata?.on_chain_metadata || {}).map(([key, value]) => {
                    // Skip entries that are arrays or objects
                    if (Array.isArray(value) || (typeof value === 'object' && value !== null)) {
                      return null;
                    }

                    return (
                      <MetadataText key={key}>
                        {key}
                        <MetadataValue> {value}</MetadataValue>
                      </MetadataText>
                    );
                  }).filter(Boolean)
                )}
              </TextContainer>
            </MetadataContainer>
          )}
        </RowContainer>
      )}
      <HorizontalDivider></HorizontalDivider>
      <GridControls 
        filterVisibility={filterVisibility} 
        toggleFilterVisibility={toggleFilterVisibility} 
        numberVisibility={numberVisibility} 
        toggleNumberVisibility={toggleNumberVisibility} 
        zoomGrid={zoomGrid} 
        toggleGridType={toggleGridType} 
        handleSortOptionChange={handleSortOptionChange} 
        handleFilterOptionsChange={handleFilterOptionsChange} 
        selectedFilterOptions={selectedFilterOptions}
        filtersEnabled={true}
        initialOption={'newest'}
        includeRelevance={false}
      />
      <RowContainer>
        <FilterMenu isOpen={filterVisibility} onSelectionChange ={handleFilterOptionsChange} onClose={toggleFilterVisibility} initialSelection={selectedFilterOptions}></FilterMenu>
        <GalleryContainer>
          <GalleryInfiniteScroll baseApi={baseApi} numberVisibility={numberVisibility} zoomGrid={zoomGrid} />
        </GalleryContainer>
      </RowContainer>
    </PageContainer>
  );
};

const MetadataContainer = styled.div`
  display: flex;
  flex-direction: row;
  width: 100%;
  padding: 0.75rem;
  background-color: ${theme.colors.background.primary};
  border-radius: 0.25rem;
`;

const MetadataButton = styled.button`
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 0.5rem;
  background-color: transparent;
  border: none;
  cursor: pointer;
  padding: 0;
  margin: 0;
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${theme.colors.text.secondary};
  text-decoration: none;
  transition: all 200ms ease;

  svg {
    fill: ${theme.colors.text.secondary};
    transition: all 200ms ease;
  }

  &:hover {
    color: ${theme.colors.text.primary};
    svg {
      fill: ${theme.colors.text.primary};
    }
  }

  &:active {
    transform: scale(0.98);
  }
`;

const BorderedTagSection = styled.div`
  display: flex;
  position: relative;
  padding-left: calc(2px + 0.75rem);
  
  &::before {
    content: '';
    position: absolute;
    left: 0;
    top: 0;
    bottom: 0;
    width: 2px;
    background-color: ${theme.colors.border};
    border-radius: 1px;
  }
`;

const TextContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  padding: 0;
  margin: 0;
`;

const MetadataText = styled.p`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${theme.colors.text.secondary};
  margin: 0;
  padding: 0;
`;

const MetadataValue = styled.span`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  line-height: 1.5rem;
  color: ${theme.colors.text.primary};
  margin: 0;
  padding: 0;
`;

export default Children;
