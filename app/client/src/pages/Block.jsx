import { IMAGE_FILTERS } from "../navigation/gridQuery";
import LocalTime from "../components/LocalTime";
import { useLoaderData } from "react-router";
import { useGridApi } from "../hooks/usePagedRows";
import { block as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute(false);

import React, { useState } from 'react';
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
import { BlockIcon } from '../components/common/Icon';

// import utils
import { 
  addCommas, 
  formatSatsString, 
  shortenBytesString 
} from '../utils/format';

const Block = () => {
  let { number } = useParams();
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [filterVisibility, setFilterVisibility] = useState(false);
  const [zoomGrid, setZoomGrid] = useState(true);
  
  const [selectedSortOption, setSelectedSortOption] = useState('newest');
  const [selectedFilterOptions, setSelectedFilterOptions] = useState(IMAGE_FILTERS);
  const baseApi = useGridApi(selectedSortOption, selectedFilterOptions);
  const { stats: blockStats } = useLoaderData();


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

  return (
    <PageContainer>
      <HeaderContainer>
        <MainContentStack>
          <InfoText>Block</InfoText>
          <DetailsStack>
            <ImageContainer>
              <InscriptionIcon endpoint={"/bun/block_icon/"+number} useBlockIconDefault={true} size={'8rem'} />
            </ImageContainer>
            <Stack gap={'.5rem'}>
              <MainText as="h1">{addCommas(number)}</MainText>
              <InfoText>Created <LocalTime milliseconds={blockStats?.block_timestamp} /></InfoText>
            </Stack>
          </DetailsStack>
        </MainContentStack>
      </HeaderContainer>
      <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
        <Tag isLarge={true} value={blockStats?.block_inscription_count ? addCommas(blockStats?.block_inscription_count) : 0} category={'Inscriptions'} />
        <Tag isLarge={true} value={blockStats?.block_tx_count ? addCommas(blockStats?.block_tx_count) : 0} category={'Transactions'} />
        <Tag isLarge={true} value={blockStats?.block_size ? shortenBytesString(blockStats.block_size) : 0} category={'Size'} />
        <Tag isLarge={true} value={blockStats?.block_volume ? formatSatsString(blockStats.block_volume) : "0 BTC"} category={'Traded Volume'} />
        <Tag isLarge={true} value={blockStats?.block_fees ? formatSatsString(blockStats.block_fees) : "0 BTC"} category={'Total Fees'} />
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
        initialOption={'newest'}
        includeRelevance={false}
      />
      {/* <RowContainer>
        <Stack horizontal={true} center={false} style={{gap: '.75rem'}}>
          <FilterButton onClick={toggleFilterVisibility}>
            <FilterIcon size={'1.25rem'} color={'#000000'}></FilterIcon>
          </FilterButton>
          <VisibilityButton onClick={toggleNumberVisibility}>
            <EyeIcon size={'1.25rem'} color={numberVisibility ? '#000000' : '#959595'}></EyeIcon>
          </VisibilityButton>
          <GridTypeButton onClick={toggleGridType}>
            <GridIcon size={'1.25rem'} color={zoomGrid ? '#959595' : '#000000'}></GridIcon>
          </GridTypeButton>
        </Stack>
        <SortbyDropdown onOptionSelect={handleSortOptionChange} />
      </RowContainer> */}
      <RowContainer>
        <FilterMenu isOpen={filterVisibility} onSelectionChange ={handleFilterOptionsChange} onClose={toggleFilterVisibility} initialSelection={selectedFilterOptions}></FilterMenu>
        <GalleryContainer>
          <GalleryInfiniteScroll baseApi={baseApi} numberVisibility={numberVisibility} zoomGrid={zoomGrid} />
        </GalleryContainer>
      </RowContainer>
    </PageContainer>
  )
}

export default Block;
