import { useLoaderData, useLocation, useNavigation } from "react-router";
import { search as loadRoute } from "../navigation/loaders.server";
export const loader = loadRoute;

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from "react-router-dom";
import styled from 'styled-components';
import Gallery from '../components/Gallery';
import Stack from '../components/Stack';
import SortbyDropdown from '../components/Dropdown';
import InfoText from '../components/common/text/InfoText';
import PageContainer from '../components/layout/PageContainer';
import { HorizontalDivider } from '../components/grid/Layout';
import IconButton from '../components/common/buttons/IconButton';
import Spinner from '../components/Spinner';
import { DotGridIcon, EraseIcon, EyeIcon, GridIcon, SearchIcon, UploadIcon } from '../components/common/Icon';
import theme from '../styles/theme';

const Search = () => {
  const { query } = useParams();
  const { state } = useLocation();
  const navigation = useNavigation();
  const navigate = useNavigate();
  const { items, searchError } = useLoaderData();
  const [numberVisibility, setNumberVisibility] = useState(true);
  const [inscriptionList, setInscriptionList] = useState(items);
  const [searchInput, setSearchInput] = useState(query ?? "");
  const [error, setError] = useState(searchError);
  const [imageName, setImageName] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [zoomGrid, setZoomGrid] = useState(true);
  const fileInputRef = useRef(null);
  const upload = useRef(null);
  const isLoading = uploading || navigation.state === "loading";
  const firstLoad = !query && !imageName && !isLoading;

  // Moving from a text query to /search remounts the route. Keep the result
  // in that history entry, without storing the uploaded file. Restore it after
  // hydration because the server cannot read browser history on a reload.
  useEffect(() => {
    setImageName(state?.imageSearch?.name ?? null);
    setInscriptionList(state?.imageSearch?.items ?? items);
    setSearchInput(query ?? "");
    setError(searchError);
    return () => upload.current?.abort();
  }, [state, items, query, searchError]);

  const submitSearch = (term) => {
    if (!term.trim()) return setError("Enter a search term.");
    upload.current?.abort();
    setError(null);
    navigate("/search/" + encodeURIComponent(term.trim()));
  };

  const onImageChange = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    event.target.value = "";
    upload.current?.abort();
    const controller = new AbortController();
    upload.current = controller;
    setUploading(true);
    setError(null);
    try {
      const response = await fetch("/search_api/search_by_image?n=48", {
        method: "POST", body: file, signal: controller.signal
      });
      if (!response.ok) throw new Error("Image search failed");
      const matches = await response.json();
      if (!Array.isArray(matches)) throw new Error("Expected search results");
      if (!controller.signal.aborted) {
        navigate("/search", { state: { imageSearch: { name: file.name, items: matches } } });
      }
    } catch {
      if (!controller.signal.aborted) setError("Image search failed. Please try again.");
    } finally {
      if (upload.current === controller) setUploading(false);
    }
  };

  const handleSortOptionChange = (option) => {
    let inscriptions = [...inscriptionList];    
    if (option==="most_relevant") {
      inscriptions = inscriptions.sort((a,b)=>b.distance-a.distance);
    } else if (option==="newest") {
      inscriptions = inscriptions.sort((a,b)=>b.sequence_number-a.sequence_number);
    } else if (option==="oldest") {
      inscriptions = inscriptions.sort((a,b)=>a.sequence_number-b.sequence_number);
    } else if (option==="newest_sat") {
      inscriptions = inscriptions.sort((a,b)=>b.sat-a.sat);
    } else if (option==="oldest_sat") {
      inscriptions = inscriptions.sort((a,b)=>a.sat-b.sat);
    } else if (option==="biggest") {
      inscriptions = inscriptions.sort((a,b)=>b.content_length-a.content_length);
    } else if (option==="smallest") {
      inscriptions = inscriptions.sort((a,b)=>a.content_length-b.content_length);
    } else if (option==="highest_fee") {
      inscriptions = inscriptions.sort((a,b)=>b.genesis_fee-a.genesis_fee);
    } else if (option==="lowest_fee") {
      inscriptions = inscriptions.sort((a,b)=>a.genesis_fee-b.genesis_fee);
    }
    setInscriptionList(inscriptions);
  };

  return (
    <PageContainer>
      <RowContainer style={{justifyContent: 'flex-start'}}>
        <PageText>Visual Search</PageText>
      </RowContainer>
      <HorizontalDivider></HorizontalDivider>
      <RowContainer style={{gap: '0.75rem'}}>
        <IconButton onClick={() => setNumberVisibility(value => !value)}>
          <EyeIcon size={'1.25rem'} color={numberVisibility ? theme.colors.text.primary : theme.colors.text.secondary}></EyeIcon>
        </IconButton>
        <IconButton onClick={() => setZoomGrid(value => !value)}>
          {zoomGrid ? (
            <GridIcon size={'1.25rem'} color={theme.colors.text.primary} />
          ) : (
            <DotGridIcon size={'1.25rem'} color={theme.colors.text.primary} />
          )}
        </IconButton>
        <SearchContainer>
          <SearchIcon size={'1.25rem'} color={theme.colors.text.secondary}></SearchIcon>
          <form onSubmit={event => {
            event.preventDefault();
            submitSearch(searchInput);
          }}>
            <SearchInput 
              placeholder='Search for inscriptions'
              type='text'
              onChange={event => {
                setSearchInput(event.target.value);
                setError(null);
              }}
              value={searchInput}
              isError={!!error}
            />
          </form>
        </SearchContainer>
        <Stack horizontal={true} style={{gap: '0.75rem', justifyContent: 'flex-end'}}>
          <input 
            type="file" 
            accept='image/*' 
            onChange={onImageChange}
            style={{ display: 'none' }} // Hide the file input
            ref={fileInputRef} // Attach the ref
          />
          <IconButton onClick={() => fileInputRef.current?.click()}>
            <UploadIcon size={'1.25rem'} color={theme.colors.text.primary}></UploadIcon>
          </IconButton>
          <SortbyDropdown 
            onOptionSelect={handleSortOptionChange}
            initialOption={'most_relevant'}
            includeRelevance={true}
          />
        </Stack>
      </RowContainer>

      {firstLoad && (
        <Stack horizontal={false} center={true} style={{gap: '1.5rem', width: '100%', marginTop: '1.5rem'}}>
          <InfoText islarge={true} style={{textAlign: 'center', textWrap: 'wrap'}}>
            Type something or upload an image to find similar inscriptions. Try with one of these keywords:
          </InfoText>
          <RowContainer style={{gap: '0.75rem', flexWrap: 'wrap', maxWidth: '30rem'}}>
            <SearchButton onClick={() => submitSearch('running bitcoin')}>running bitcoin</SearchButton>
            <SearchButton onClick={() => submitSearch('messi')}>messi</SearchButton>
            <SearchButton onClick={() => submitSearch('world peace')}>world peace</SearchButton>
            <SearchButton onClick={() => submitSearch('cordyceps')}>cordyceps</SearchButton>
            <SearchButton onClick={() => submitSearch('free ross')}>free ross</SearchButton>
          </RowContainer>
        </Stack>
      )}

      {isLoading && (
        <RowContainer style={{justifyContent: 'center', margin: '1.5rem 0'}}>
          <Spinner />
        </RowContainer>
      )}
      
      {error && !isLoading && (
        <RowContainer style={{justifyContent: 'center'}}>
          <ErrorMessage role="alert">{error}</ErrorMessage>
        </RowContainer>
      )}
      
      {!isLoading && !error && inscriptionList.length > 0 && (
        <>
          <RowContainer style={{justifyContent: 'flex-start', alignItems: 'center', margin: '0.5rem 0'}}>
            <Stack horizontal={true} center={true} style={{gap: '.5rem', flexWrap: 'wrap'}}>
              <SummaryText>{`Showing top results for "${imageName ?? query}"`}</SummaryText>
              <ClearButton onClick={() => navigate("/search")}>
                Clear
              </ClearButton>
            </Stack>
          </RowContainer>
          <RowContainer>
            <Gallery inscriptionList={inscriptionList} numberVisibility={numberVisibility} zoomGrid={zoomGrid} />
          </RowContainer>
        </>
      )}
    </PageContainer>
  )
}

const RowContainer = styled.div`
  display: flex;
  flex-direction: row;
  align-items: center;
  justify-content: center;
  width: 100%;
`;

const PageText = styled.h1`
  font-family: ${theme.typography.fontFamilies.bold};
  font-size: 1.5rem;
  line-height: 2rem;
  margin: 0;
`;

const SearchContainer = styled.div`
  width: 100%;
  height: 2.75rem;
  display: flex;
  flex-direction: row;
  align-items: center;
  background-color: ${theme.colors.background.primary};
  border: none;  
  border-radius: 1.5rem;
  padding: 0 1rem;
  gap: .5rem;
  position: relative;
`;

const SearchInput = styled.input`
  width: auto;
  height: auto;
  border: 2px solid transparent;
  border-radius: 1.5rem;
  transition: all 200ms ease;
  background-color: transparent;
  white-space: nowrap;
  text-overflow: ellipsis;
  overflow: hidden;
  margin: 0;
  outline: none;
  font-family: ${theme.typography.fontFamilies.medium};
  color: ${theme.colors.text.secondary};
  font-size: 1rem;
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 0 1rem 0 2.5rem;
  box-sizing: border-box;

  &:hover {
    border: 2px solid ${theme.colors.border};
  }

  &:focus {
    border: 2px solid ${props => props.isError ? '#FF0000' : theme.colors.border};
  }

  &::placeholder { /* Chrome, Firefox, Opera, Safari 10.1+ */
    color: ${theme.colors.text.secondary};
  }
  
  &:-ms-input-placeholder { /* Internet Explorer 10-11 */
    color: ${theme.colors.text.secondary};
  }
  
  &::-ms-input-placeholder { /* Microsoft Edge */
    color: ${theme.colors.text.secondary};
  }
`;

const SummaryText = styled.p`
  font-size: 1rem;
  color: ${theme.colors.text.primary};
  margin: 0;
  flex-shrink: 0;
`;

const SearchButton = styled.button`
  border-radius: 1.5rem;
  border: none;
  padding: .5rem 1rem;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  gap: .5rem;
  white-space: nowrap; 
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  color: ${theme.colors.text.primary};
  background-color: ${theme.colors.background.primary};
  transition: all 200ms ease;
  transform-origin: center center;
  flex-shrink: 1;
  overflow: hidden;

  &:hover {
    background-color: ${theme.colors.background.secondary};
    color: ${theme.colors.text.primary};
  }

  &:active {
    transform: scale(0.96);
  };
`;

const ClearButton = styled.button`
  border: none;
  padding: 0;
  margin: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  gap: .5rem;
  white-space: nowrap; 
  font-family: ${theme.typography.fontFamilies.medium};
  font-size: 1rem;
  color: ${theme.colors.text.secondary};
  background-color: ${theme.colors.background.white};
  transition: all 200ms ease;
  transform-origin: center center;
  flex-shrink: 1;
  overflow: hidden;

  &:hover {
    color: ${theme.colors.text.primary};
  }

  &:active {
    transform: scale(0.96);
  };
`;

const ErrorMessage = styled.p`
  color: #FF0000;
  font-size: 1rem;
  padding: 0;
  margin: 0;
  font-family: ${theme.typography.fontFamilies.medium};
  text-align: center;
  text-wrap: wrap;
`;

export default Search;
