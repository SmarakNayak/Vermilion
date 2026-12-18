import LocalTime from "../components/LocalTime";
import { useGallerySeed } from "../hooks/useGallerySeed";
import { useMemo } from "react";
import { useLoaderData } from "react-router";
import { gallery as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute;

import { useState } from 'react';
import styled from 'styled-components';
import { useParams } from "react-router-dom";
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
  LoadingContainer,
  SocialStack,
} from '../components/grid/Layout';
import GridControls from '../components/grid/GridControls';
import { GridHeaderSkeleton } from '../components/grid/GridHeaderSkeleton';
import MainText from '../components/common/text/MainText';
import InfoText from '../components/common/text/InfoText';
import Stack from '../components/Stack';
import FilterMenu from '../components/FilterMenu';
import { GridContainer, EmptyStateContainer } from '../components/GalleryInfiniteScroll';
import GridItemContainer from '../components/GridItemContainer';
import InscriptionIcon from '../components/InscriptionIcon';
import Tag from '../components/Tag';
import Spinner from '../components/Spinner';

// import icons
import { ArrowSquareIcon, ChevronDownSmallIcon, ImageBadgeIcon } from '../components/common/Icon';
import { ChevronRightSmallIcon } from '../components/common/Icon/icons/ChevronRightSmallIcon';

// import utils
import {
  addCommas,
  formatSatsString,
  shortenBytesString,
} from '../utils/format';

// Effect and atoms imports
import { Effect, Stream, Option, Data, Schema } from 'effect';
import { Atom, useAtom, Result, useAtomValue, useAtomInitialValues } from '@effect-atom/atom-react';
import { rustClientRuntime, RustClientService } from '../atoms/rustAtoms';
import type { ContentType, SatributeType, CharmType } from '../api/rustClient/RustClient';
import { InscriptionSortBy, FullMetadata, GallerySummary } from '../api/rustClient/RustClient';
import { useScrollBottom } from '../hooks/useScrollBottom';
import { extractArtistFromMetadata, extractCollectionTitleFromMetadata } from '../utils/metadata';
import { gallerySummaryAtomFamily, inscriptionMetadataAtomFamily } from '../atoms/rustFamilyAtomics';
import { MetadataContainer, MetadataButton, BorderedTagSection, TextContainer, MetadataText, MetadataValue } from './OnChainCollection';
import Tooltip from '../components/common/Tooltip';
import IconButton from '../components/common/buttons/IconButton';
import { ButtonWrapper } from '../components/common/buttons/ButtonWrapper';

class GalleryInscriptionsParams extends Data.Class<{
  readonly galleryId: string | undefined;
  readonly sortBy: typeof InscriptionSortBy.Type;
  readonly "Content Type": ReadonlyArray<typeof ContentType.Type>;
  readonly "Satributes": ReadonlyArray<typeof SatributeType.Type>;
  readonly "Charms": ReadonlyArray<typeof CharmType.Type>;
}> {}

// Pull-based Atom family for infinite scroll gallery inscriptions
const makeGalleryPull = (params: GalleryInscriptionsParams, initial: readonly FullMetadata[], page: number) =>
  rustClientRuntime.pull((get) => {
    // Create a stream that yields paginated results
    return Stream.unfoldEffect(0, (page_number) =>
      Effect.gen(function* () {
        if (!params.galleryId) return Option.none();
        if (page_number === 0 && params.sortBy === "newest" && !params["Content Type"].length && !params.Satributes.length && !params.Charms.length) {
          return initial.length ? Option.some([initial, page] as const) : Option.none();
        }
        const rustClient = yield* RustClientService;
        const result = yield* rustClient["GET/inscriptions_in_gallery/{gallery_id}"](params.galleryId, {
          sort_by: params.sortBy,
          page_number,
          page_size: 20,
          content_types: params["Content Type"],
          satributes: params["Satributes"],
          charms: params["Charms"],
        });
        if (result.length === 0) return Option.none();
        return Option.some([result, page_number + 1] as const);
      }).pipe(
        Effect.catchAll((error) => Effect.die(error))
      )
    ).pipe(
      Stream.takeUntil((chunk) => chunk.length < 20), // Stop after emitting partial chunk
      Stream.flatMap(Stream.fromIterable), // Return array instead of array of arrays
    );
  });

const Gallery = () => {
  let { gallery_id } = useParams<{ gallery_id: string }>();
  const [metadataVisibility, setMetadataVisibility] = useState(false);
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [filterVisibility, setFilterVisibility] = useState(false);
  const [zoomGrid, setZoomGrid] = useState(true);

  const [selectedSortOption, setSelectedSortOption] = useState<typeof InscriptionSortBy.Type>('newest');
  const [selectedFilterOptions, setSelectedFilterOptions] = useState({
    "Content Type": [] as ReadonlyArray<typeof ContentType.Type>,
    "Satributes": [] as ReadonlyArray<typeof SatributeType.Type>,
    "Charms": [] as ReadonlyArray<typeof CharmType.Type>
  });

  const data = useLoaderData<typeof loader>();
  useAtomInitialValues([
    [gallerySummaryAtomFamily(gallery_id), Result.success(Schema.decodeUnknownSync(GallerySummary)(data.summary))],
    [inscriptionMetadataAtomFamily(gallery_id), Result.success(Schema.decodeUnknownSync(FullMetadata)(data.metadata))]
  ]);
  const gallerySummaryResult = useAtomValue(gallerySummaryAtomFamily(gallery_id));
  const galleryInscriptionMetadataResult = useAtomValue(inscriptionMetadataAtomFamily(gallery_id));
  const combinedGallerySummaryResult = Result.all({
    gallerySummary: gallerySummaryResult,
    galleryMetadata: galleryInscriptionMetadataResult
  }); // Combine both results to handle loading and error states together


  // Create the pull atom for the current gallery and filters
  const initial = useMemo(() => Schema.decodeUnknownSync(Schema.Array(FullMetadata))(data.items), [data]);
  const pull = useMemo(() => makeGalleryPull(new GalleryInscriptionsParams({
    galleryId: gallery_id,
    sortBy: selectedSortOption,
    "Content Type": selectedFilterOptions["Content Type"],
    "Satributes": selectedFilterOptions.Satributes,
    "Charms": selectedFilterOptions.Charms,
  }), initial, data.page ?? 1),
  [data, gallery_id, selectedSortOption, selectedFilterOptions]);

  const galleryInscriptionsPullAtom = useGallerySeed(pull, initial);
  const [galleryInscriptionsResult, pullMoreInscriptions] = useAtom(galleryInscriptionsPullAtom);

  useScrollBottom(pullMoreInscriptions);

  const toggleNumberVisibility = () => {
    setNumberVisibility(!numberVisibility);
  };

  const toggleMetadataVisibility = () => {
    setMetadataVisibility(!metadataVisibility);
  };

  const toggleFilterVisibility = () => {
    setFilterVisibility(!filterVisibility);
  };

  const toggleGridType = () => {
    setZoomGrid(!zoomGrid);
  };

  const handleSortOptionChange = (option: typeof InscriptionSortBy.Type) => {
    setSelectedSortOption(option);
  };

  const handleFilterOptionsChange = (filterOptions: {
    "Content Type": ReadonlyArray<typeof ContentType.Type>;
    "Satributes": ReadonlyArray<typeof SatributeType.Type>;
    "Charms": ReadonlyArray<typeof CharmType.Type>;
  }) => {
    setSelectedFilterOptions(filterOptions);
  };

  const artistText = (onChainMetatdata: any) => {
    const artist = extractArtistFromMetadata(onChainMetatdata);
    return artist ? `Created by ${artist} • ` : '';
  }

  return (
    <PageContainer>
      {Result.builder(combinedGallerySummaryResult)
        .onInitial(
          () => <GridHeaderSkeleton 
            pageType={'Onchain Gallery'} 
            hasDescription={false} 
            numTags={5}
          />
        )
        .onSuccess(({ gallerySummary, galleryMetadata }) => 
          <>
            <HeaderContainer>
              <MainContentStack>
                <InfoText>Onchain Gallery</InfoText>
                <DetailsStack>
                  <ImageContainer>
                    <InscriptionIcon endpoint={`/bun/rendered_content/${gallery_id}`} useBlockIconDefault={false} size={'8rem'} />
                  </ImageContainer>
                  <Stack gap={'.5rem'}>
                    <MainText as="h1">
                      {extractCollectionTitleFromMetadata(galleryMetadata.on_chain_metadata) || 'Gallery ' + addCommas(galleryMetadata.number)}
                    </MainText>
                    <InfoText>{artistText(galleryMetadata.on_chain_metadata)}Gallery inscribed <LocalTime seconds={gallerySummary.gallery_inscribed_date} dateOnly /></InfoText>
                  </Stack>
                </DetailsStack>
              </MainContentStack>
              <SocialStack>
                <Tooltip content={"View original gallery inscription"}>
                  <ButtonWrapper>
                    <IconButton onClick={() => window.open('/inscription/' + galleryMetadata.number, '_blank', 'noopener noreferrer')}>
                      <ArrowSquareIcon size={'1.25rem'} />
                    </IconButton>
                  </ButtonWrapper>
                </Tooltip>
              </SocialStack>
            </HeaderContainer>
            <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
              <Tag isLarge={true} value={gallerySummary.supply ? addCommas(gallerySummary.supply) : 0} category={'Supply'} />
              <Tag isLarge={true} value={gallerySummary.total_volume ? formatSatsString(gallerySummary.total_volume) : "0 BTC"} category={'Traded Volume'} />
              <Tag isLarge={true} value={gallerySummary.range_start ? addCommas(gallerySummary.range_start) + " to " + addCommas(gallerySummary.range_end) : ""} category={'Range'} />
              <Tag isLarge={true} value={gallerySummary.total_inscription_size ? shortenBytesString(gallerySummary.total_inscription_size) : 0} category={'Total Size'} />
              <Tag isLarge={true} value={gallerySummary.total_inscription_fees ? formatSatsString(gallerySummary.total_inscription_fees) : "0 BTC"} category={'Total Fees'} />
              <Tag isLarge={true} value={gallerySummary.boost_count} category={'Total Boosts'} />
            </RowContainer>
            {(galleryMetadata.on_chain_metadata && Object.keys(galleryMetadata.on_chain_metadata as any)?.length > 0) && (
              <RowContainer style={{gap: '.5rem', flexFlow: 'wrap'}}>
                <MetadataButton onClick={() => setMetadataVisibility(!metadataVisibility)}>
                  {metadataVisibility ? <ChevronDownSmallIcon size={'1.25rem'} /> : <ChevronRightSmallIcon size={'1.25rem'} />}
                  Onchain Metadata
                </MetadataButton>
                {metadataVisibility && (
                  <MetadataContainer>
                    <BorderedTagSection />
                    <TextContainer>
                      {typeof galleryMetadata.on_chain_metadata === 'string' ? (
                        <MetadataValue>{galleryMetadata.on_chain_metadata}</MetadataValue>
                      ) : (
                        Object.entries(galleryMetadata.on_chain_metadata || {}).map(([key, value]) => {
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
          </>
        )
        .render()
      }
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
          {Result.builder(galleryInscriptionsResult)
            .onInitial(() => <LoadingContainer><Spinner /></LoadingContainer>)
            .onErrorTag('NoSuchElementException', () =>  
              <EmptyStateContainer>
                <ImageBadgeIcon size={'1.5rem'} color={theme.colors.text.secondary} />
                <h2>No inscriptions found</h2>
                <p>We could not find any inscriptions that match your search criteria</p>
              </EmptyStateContainer>
            )
            .onDefect((error) => <ErrorText> {'Error loading gallery inscriptions. Please refresh and try again' + error}</ErrorText>)
            .onSuccess((galleryInscriptions) =>
              <>
                <GridContainer zoomGrid={zoomGrid}>
                  {galleryInscriptions.items.map(
                    entry => {
                      const onChainArtist = extractArtistFromMetadata(entry.on_chain_metadata);
                      const onChainTitle = extractCollectionTitleFromMetadata(entry.on_chain_metadata);

                      return (
                        <GridItemContainer
                          collection={entry.collection_name}
                          collection_symbol={entry.collection_symbol}
                          content_type={entry.content_type}
                          content_length={entry.content_length}
                          id={entry.id}
                          is_boost={entry.delegate}
                          is_child={entry.parents?.length > 0}
                          is_recursive={entry.is_recursive}
                          item_name={onChainTitle}
                          key={entry.number}
                          number={entry.number}
                          numberVisibility={numberVisibility}
                          //onChainTitle={onChainTitle}
                          //onChainArtist={onChainArtist}
                          rune={entry.spaced_rune}
                          //isGalleryPage={true} // to show title instead of number if available
                        />
                      );
                    }
                  )}
                </GridContainer>
                {galleryInscriptionsResult.waiting && (
                  <LoadingContainer><Spinner /></LoadingContainer>
                )}
              </>
            )
            .render()
          }
        </GalleryContainer>
      </RowContainer>
    </PageContainer>
  );
};


const ErrorText = styled.p`
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  color: ${theme.colors.background.verm};
  text-align: center;
  margin: 2rem 0;
`;

export default Gallery;