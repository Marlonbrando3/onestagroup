import React from "react";
import SearchComponentsList from "./SearchComponentsList";
import SearchResults from "../../components/SearchEngine/SearchResults";
import Pagination from "./Pagination";

type ServerSideProps = {
  properties: any;
  query: any;
  country: any;
  count: any;
  current?: any;
  totalPages?: any;
};

type FunctionProps = {
  handleShowMobileFilters: any;
  mobileButtonSearchEngine: any;
  searchEngine: any;
  loader: any;
  setLoader: any;
  isMobileFiltersOpen: any;
  setIsMobileFiltersOpen: any;
  totalCount: any;
  locale?: "pl" | "en";
  /** Spanish PL catalogue renders its own search above the results. */
  hideFilters?: boolean;
  /** Liczba ofert pokazywana w wyszukiwarce nad wynikami – bez drugiego „Znaleziono N”. */
  hideResultsCount?: boolean;
  /** Nagłówek H2 nad listą ofert zamiast „Oferty nieruchomości”. */
  resultsHeading?: string;
};

type SearchEngineProps = FunctionProps & ServerSideProps;

export default function SearchEngine({
  handleShowMobileFilters,
  searchEngine,
  mobileButtonSearchEngine,
  count,
  loader,
  setLoader,
  isMobileFiltersOpen,
  setIsMobileFiltersOpen,
  locale = "pl",
  hideFilters = false,
  ...restProps
}: SearchEngineProps) {
  return (
    <>
      <div className="flex flex-col items-start justify-center w-full">
        <SearchComponentsList
          loader={loader}
          setLoader={setLoader}
          handleShowMobileFilters={handleShowMobileFilters}
          mobileButtonSearchEngine={mobileButtonSearchEngine}
          searchEngine={searchEngine}
          isMobileFiltersOpen={isMobileFiltersOpen}
          setIsMobileFiltersOpen={setIsMobileFiltersOpen}
          locale={locale}
          hideFilters={hideFilters}
        />
        <SearchResults
          {...restProps}
          count={count}
          loader={loader}
          setLoader={setLoader}
          locale={locale}
        />
        <Pagination
          currentPage={restProps.current}
          totalPages={restProps.totalPages}
          wide={Boolean((restProps as any).hideResultsCount)}
        />
      </div>
    </>
  );
}
