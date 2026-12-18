import { IMAGE_FILTERS } from "../navigation/gridQuery";
import LocalTime from "../components/LocalTime";
import { useLoaderData } from "react-router";
import { useGridApi } from "../hooks/usePagedRows";
import { block as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute(true);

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
  shortenBytesString, 
} from '../utils/format';

const SatBlock = () => {
  let { number } = useParams();
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [filterVisibility, setFilterVisibility] = useState(false);
  const [zoomGrid, setZoomGrid] = useState(true);
  
  const [selectedSortOption, setSelectedSortOption] = useState('newest');
  const [selectedFilterOptions, setSelectedFilterOptions] = useState(IMAGE_FILTERS);
  const baseApi = useGridApi(selectedSortOption, selectedFilterOptions);
  const { stats: satBlockStats } = useLoaderData();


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
          <InfoText>Sat Creation Block</InfoText>
          <DetailsStack>
            <ImageContainer>
              <InscriptionIcon endpoint={"/bun/sat_block_icon/"+number} useBlockIconDefault={true} size={'8rem'} />
            </ImageContainer>
            <Stack gap={'.5rem'}>
              <MainText as="h1">{addCommas(number)}</MainText>
              <InfoText>Created <LocalTime milliseconds={satBlockStats?.sat_block_timestamp} /></InfoText>
            </Stack>
          </DetailsStack>
        </MainContentStack>
      </HeaderContainer>
      <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
        <Tag isLarge={true} value={satBlockStats?.sat_block_inscription_count ? addCommas(satBlockStats?.sat_block_inscription_count) : 0} category={'Inscriptions'} />
        <Tag isLarge={true} value={satBlockStats?.sat_block_inscription_size ? shortenBytesString(satBlockStats.sat_block_inscription_size) : 0} category={'Total Inscription Size'} />
        <Tag isLarge={true} value={satBlockStats?.sat_block_inscription_fees ? formatSatsString(satBlockStats.sat_block_inscription_fees) : "0 BTC"} category={'Total Inscription Fees'} />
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
      <RowContainer>
        <FilterMenu isOpen={filterVisibility} onSelectionChange ={handleFilterOptionsChange} onClose={toggleFilterVisibility} initialSelection={selectedFilterOptions}></FilterMenu>
        <GalleryContainer>
          <GalleryInfiniteScroll baseApi={baseApi} numberVisibility={numberVisibility} zoomGrid={zoomGrid} />
        </GalleryContainer>
      </RowContainer>
    </PageContainer>
  )
}

export default SatBlock;
