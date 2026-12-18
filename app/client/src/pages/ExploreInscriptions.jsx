import { IMAGE_FILTERS } from "../navigation/gridQuery";
import { useGridApi } from "../hooks/usePagedRows";
import { inscriptions as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute;

import React, { useState, useEffect } from 'react';
import styled from 'styled-components';
import ReactGA from 'react-ga4';
import SortbyDropdown from '../components/Dropdown';
import FilterMenu from '../components/FilterMenu';
import GalleryInfiniteScroll from '../components/GalleryInfiniteScroll';
import GridControls from '../components/grid/GridControls';
import Stack from '../components/Stack';
import { EyeIcon, FilterIcon, GridIcon, DotGridIcon } from '../components/common/Icon';
import theme from '../styles/theme';
import { HorizontalDivider } from '../components/grid/Layout';

const ExploreInscriptions = () => {
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [filterVisibility, setFilterVisibility] = useState(false);
  const [selectedSortOption, setSelectedSortOption] = useState('newest');
  const [selectedFilterOptions, setSelectedFilterOptions] = useState(IMAGE_FILTERS);
  const [zoomGrid, setZoomGrid] = useState(true);

  const baseApi = useGridApi(selectedSortOption, selectedFilterOptions);
  // record event in GA
  useEffect(() => {
    ReactGA.send({
      hitType: "pageview",
      page: location.pathname + location.search
    });
  }, [])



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
  
  //inscription handlers
  const handleSortOptionChange = (option) => {
    setSelectedSortOption(option);
  };

  const handleFilterOptionsChange = (filterOptions) => {
    setSelectedFilterOptions(filterOptions);
  };

  return (
    <MainContainer>
      <RowContainer style={{justifyContent: 'flex-start'}}>
        <PageText>Inscriptions</PageText>
      </RowContainer>
      <HorizontalDivider />    
      <Stack horizontal={false} center={false} style={{gap: '1.5rem', width: '100%'}}>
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
      </Stack>
    </MainContainer>    
  )
}

const MainContainer = styled.div`
  width: calc(100% - 6rem);
  padding: 1.5rem 3rem 2.5rem 3rem;
  margin: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 1.5rem;
  transition: all 200ms ease;

  @media (max-width: 864px) {
    width: calc(100% - 2rem);
    padding: 1.5rem 1rem 2.5rem 1rem;
  }
`;

const RowContainer = styled.div`
  display: flex;
  flex-direction: row;
  align-items: flex-start;
  justify-content: center;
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

const SectionContainer = styled.div`
  display: flex;
  flex-direction: row;
  flex: 1;
  gap: 1rem;
  width: 100%;
  padding-bottom: 1.5rem;
  border-bottom: 1px ${theme.colors.border}; solid;
  // overflow: scroll;
`;

const Divider = styled.div`
  width: 100%;
  border-bottom: 1px solid ${theme.colors.border};};
`;

const VisibilityButton = styled.button`
  height: 2.75rem;
  width: 2.75rem;
  border-radius: 1.5rem;
  border: none;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background-color: ${theme.colors.background.primary};
  transition: all 200ms ease;
  transform-origin: center center;

  &:hover {
    background-color: ${theme.colors.border};
  }

  &:active {
    transform: scale(0.96);
  }
`;

const GridTypeButton = styled.button`
  height: 2.75rem;
  width: 2.75rem;
  border-radius: 1.5rem;
  border: none;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  background-color: ${theme.colors.background.primary};
  transition: 
    background-color 350ms ease,
    transform 150ms ease;
  transform-origin: center center;

  &:hover {
    background-color: ${theme.colors.border};
  }

  &:active {
    transform: scale(0.96);
  }
`;

const FilterButton = styled.button`
  height: 2.75rem;
  width: 2.75rem;
  border-radius: 1.5rem;
  border: none;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  gap: .5rem;
  background-color: ${theme.colors.background.primary};
  transition: 
    background-color 350ms ease,
    transform 150ms ease;
  transform-origin: center center;

  &:hover {
    background-color: ${theme.colors.border};
  }

  &:active {
    transform: scale(0.96);
  }
`;

const ExploreContainer = styled.div`
  display: flex;
  flex-direction: column;
  width: 100%;
  flex; 1;
  gap: 1.5rem;
`;

export default ExploreInscriptions;
