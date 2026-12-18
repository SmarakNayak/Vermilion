import LocalTime from "../components/LocalTime";
import { useLoaderData } from "react-router";
import { useGridApi } from "../hooks/usePagedRows";
import { collection as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute;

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
  SocialStack,
  RowContainer,
  GalleryContainer,
  ImageContainer,
  HorizontalDivider,
} from '../components/grid/Layout';
import GridControls from '../components/grid/GridControls';
import MainText from '../components/common/text/MainText';
import InfoText from '../components/common/text/InfoText';
import Tooltip from '../components/common/Tooltip';
import UnstyledLink from '../components/common/UnstyledLink';
import IconButton from '../components/common/buttons/IconButton';
import Stack from '../components/Stack';
import FilterMenu from '../components/FilterMenu';
import GalleryInfiniteScroll from '../components/GalleryInfiniteScroll';
import InscriptionIcon from '../components/InscriptionIcon';
import Tag from '../components/Tag';

// import icons
import { TwitterIcon, DiscordIcon, WebIcon } from '../components/common/Icon';

// import utils
import { 
  addCommas, 
  formatSatsString, 
  shortenBytesString 
} from '../utils/format';

const Collection = () => {
  let { symbol } = useParams();
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [filterVisibility, setFilterVisibility] = useState(false);
  const [zoomGrid, setZoomGrid] = useState(true);

  const [selectedSortOption, setSelectedSortOption] = useState('oldest');
  const [selectedFilterOptions, setSelectedFilterOptions] = useState({"Content Type": [], "Satributes": [], "Charms":[]});
  const baseApi = useGridApi(selectedSortOption, selectedFilterOptions);
  const { summary: collectionSummary } = useLoaderData();


  // function to toggle visibility of inscription numbers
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

  const hasSocialLinks = collectionSummary?.twitter || collectionSummary?.discord || collectionSummary?.website;

  return (
    <PageContainer>
      <HeaderContainer>
        <MainContentStack>
          <InfoText>Collection</InfoText>
          <DetailsStack>
            <ImageContainer>
              {collectionSummary?.range_start && (
                <InscriptionIcon endpoint={`/bun/rendered_content_number/${collectionSummary?.range_start}`} useBlockIconDefault={false} size={'8rem'} />
              )}
            </ImageContainer>
            <Stack gap={'.5rem'}>
              <MainText as="h1">{collectionSummary?.name}</MainText>
              <InfoText>Created <LocalTime seconds={collectionSummary?.first_inscribed_date} dateOnly /></InfoText>
            </Stack>
          </DetailsStack>
        </MainContentStack>
        {hasSocialLinks && (
          <SocialStack>
            {collectionSummary?.twitter && (
              <Tooltip content={"Twitter"}>
                <ButtonWrapper>
                  <UnstyledLink to={collectionSummary.twitter} target='_blank'>
                    <IconButton>
                      <TwitterIcon size={'1.25rem'} color={theme.colors.text.primary} />
                    </IconButton>
                  </UnstyledLink>
                </ButtonWrapper>
              </Tooltip>
            )}
            {collectionSummary?.discord && (
              <Tooltip content={"Discord"}>
                <ButtonWrapper>
                  <UnstyledLink to={collectionSummary.discord} target='_blank'>
                    <IconButton>
                      <DiscordIcon size={'1.25rem'} color={theme.colors.text.primary} />
                    </IconButton>
                  </UnstyledLink>
                </ButtonWrapper>
              </Tooltip>
            )}
            {collectionSummary?.website && (
              <Tooltip content={"Website"}>
                <ButtonWrapper>
                  <UnstyledLink to={collectionSummary.website} target='_blank'>
                    <IconButton>
                      <WebIcon size={'1.25rem'} color={theme.colors.text.primary} />
                    </IconButton>
                  </UnstyledLink>
                </ButtonWrapper>
              </Tooltip>
            )}
          </SocialStack>
        )}
      </HeaderContainer>
      {collectionSummary?.description && collectionSummary.description.trim() !== "" && (
        <RowContainer>
          <InfoText islarge={true}>{collectionSummary.description}</InfoText>
        </RowContainer>
      )}
      <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
        <Tag isLarge={true} value={collectionSummary?.supply ? addCommas(collectionSummary?.supply) : 0} category={'Supply'} />
        <Tag isLarge={true} value={collectionSummary?.total_volume ? formatSatsString(collectionSummary.total_volume) : "0 BTC"} category={'Traded Volume'} />
        <Tag isLarge={true} value={collectionSummary?.range_start ? addCommas(collectionSummary?.range_start) + " to " + addCommas(collectionSummary?.range_end) : ""} category={'Range'} />
        <Tag isLarge={true} value={collectionSummary?.total_inscription_size ? shortenBytesString(collectionSummary.total_inscription_size) : 0} category={'Total Size'} />
        <Tag isLarge={true} value={collectionSummary?.total_inscription_fees ? formatSatsString(collectionSummary.total_inscription_fees) : "0 BTC"} category={'Total Fees'} />
      </RowContainer>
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
        initialOption={'oldest'}
        includeRelevance={false}
      />
      <RowContainer>
        <FilterMenu isOpen={filterVisibility} onSelectionChange={handleFilterOptionsChange} onClose={toggleFilterVisibility} initialSelection={selectedFilterOptions} />
        <GalleryContainer>
          <GalleryInfiniteScroll baseApi={baseApi} isCollectionPage={true} numberVisibility={numberVisibility} zoomGrid={zoomGrid} />
        </GalleryContainer>
      </RowContainer>
    </PageContainer>
  )
}

const ButtonWrapper = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  margin: 0;
`;


export default Collection;
