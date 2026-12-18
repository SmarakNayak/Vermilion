import { useLoaderData } from "react-router";
import { sat as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute;

import React, { useState, useEffect } from 'react';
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
import Gallery from '../components/Gallery';
import InscriptionIcon from '../components/InscriptionIcon';
import Tag from '../components/Tag';
import LinkTag from '../components/LinkTag';

// import icons
import { CoinIcon } from '../components/common/Icon';

// import utils
import { 
  addCommas, 
  formatSatsString, 
  formatTimestampMs, 
  shortenBytesString, 
} from '../utils/format';

const Sat = () => {
  let { sat } = useParams();
  const { metadata, inscriptions: initial } = useLoaderData();
  const [inscriptions, setInscriptions] = useState(initial);
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [zoomGrid, setZoomGrid] = useState(true);

  // function to toggle visibility of inscription numbers
  const toggleNumberVisibility = () => {
    setNumberVisibility(!numberVisibility);
  };

  const toggleGridType = () => {
    setZoomGrid(!zoomGrid);
  };

  const handleSortOptionChange = (option) => {
    let sortedInscriptions = [...inscriptions];    
    if (option==="newest") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>b.sequence_number-a.sequence_number);
    } else if (option==="oldest") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>a.sequence_number-b.sequence_number);
    } else if (option==="newest_sat") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>b.sat-a.sat);
    } else if (option==="oldest_sat") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>a.sat-b.sat);
    } else if (option==="biggest") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>b.content_length-a.content_length);
    } else if (option==="smallest") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>a.content_length-b.content_length);
    } else if (option==="highest_fee") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>b.genesis_fee-a.genesis_fee);
    } else if (option==="lowest_fee") {
      sortedInscriptions = sortedInscriptions.sort((a,b)=>a.genesis_fee-b.genesis_fee);
    }
    setInscriptions(sortedInscriptions);
  };

  return (
    <PageContainer>
      <HeaderContainer>
        <MainContentStack>
          <InfoText>Sat</InfoText>
          <DetailsStack>
            <ImageContainer>
              <CoinIcon size={'2rem'} color={theme.colors.background.verm} />
            </ImageContainer>
            <Stack gap={'.5rem'}>
              <MainText as="h1">{addCommas(sat)}</MainText>
              <InfoText>Created {metadata?.timestamp ? formatTimestampMs(metadata.timestamp * 1000) : ""}</InfoText>
            </Stack>
          </DetailsStack>
        </MainContentStack>
      </HeaderContainer>
      <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
        <Tag isLarge={true} value={metadata?.rarity ? metadata?.rarity.charAt(0).toUpperCase() + metadata?.rarity.slice(1) : ""} category={'Rarity'} />
        <Tag isLarge={true} value={metadata?.name ? metadata?.name : ""} category={'Name'} />
        <LinkTag isLarge={true} link={"/sat_block/" + metadata?.block} value={metadata?.block ? addCommas(metadata?.block) : 0} category={'Creation Block'} />
        <Tag isLarge={true} value={metadata?.epoch} category={'Epoch'} />
      </RowContainer>
      <HorizontalDivider />
      <GridControls
        numberVisibility={numberVisibility} 
        toggleNumberVisibility={toggleNumberVisibility} 
        zoomGrid={zoomGrid} 
        toggleGridType={toggleGridType} 
        handleSortOptionChange={handleSortOptionChange} 
        filtersEnabled={false}
        initialOption={'newest'}
        includeRelevance={false}
      />
      <RowContainer>
        <GalleryContainer>
          <Gallery inscriptionList={inscriptions} displayJsonToggle={false} numberVisibility={numberVisibility} zoomGrid={zoomGrid} />
        </GalleryContainer>
      </RowContainer>
    </PageContainer>
  )
}
  
export default Sat;
