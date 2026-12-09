import { importLibrary, setOptions } from "@googlemaps/js-api-loader";
import { useEffect, useRef, useState } from "react";
import AsyncSelect, { type AsyncProps } from "react-select/async";
import { components, type GroupBase, type MenuListProps } from "react-select";

type PlaceOption = {
  label: string;
  value: string | { place_id: string; structured_formatting: { main_text: string; secondary_text: string } };
  prediction?: google.maps.places.PlacePrediction;
};

export type SelectedPlace = Omit<PlaceOption, "value" | "prediction"> & {
  value: Exclude<PlaceOption["value"], string>;
  formattedAddress: string;
  location: google.maps.LatLngLiteral;
};

type Props = {
  apiKey?: string;
  primaryTypes?: string[];
  selectProps: Omit<AsyncProps<PlaceOption, false, GroupBase<PlaceOption>>, "onChange" | "loadOptions"> & {
    onChange: (place: SelectedPlace | null) => void;
  };
};

let loaderConfigured = false;

function PlacesMenuList(props: MenuListProps<PlaceOption, false>) {
  return (
    <components.MenuList {...props}>
      {props.children}
      {props.options.length > 0 && (
        <div className="px-3 py-1 text-right text-sm text-[#5e5e5e]">Google Maps</div>
      )}
    </components.MenuList>
  );
}

export default function GooglePlacesAutocomplete({ apiKey, primaryTypes, selectProps }: Props) {
  const session = useRef<google.maps.places.AutocompleteSessionToken>();
  const query = useRef(0);
  const selection = useRef(0);
  const [resolving, setResolving] = useState(false);
  const [error, setError] = useState("");
  const { onChange, ...inputProps } = selectProps;

  useEffect(() => () => {
    query.current += 1;
    selection.current += 1;
  }, []);

  async function loadOptions(input: string): Promise<PlaceOption[]> {
    const request = ++query.current;
    setError("");
    if (!apiKey || input.trim().length < 3) return [];

    await new Promise((resolve) => setTimeout(resolve, 300));
    if (request !== query.current) return [];

    try {
      if (!loaderConfigured) {
        setOptions({ key: apiKey, v: "weekly" });
        loaderConfigured = true;
      }
      const { AutocompleteSuggestion, AutocompleteSessionToken } = await importLibrary("places");
      if (request !== query.current) return [];
      session.current ??= new AutocompleteSessionToken();
      const { suggestions } = await AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: input.trim(),
        includedPrimaryTypes: primaryTypes,
        sessionToken: session.current,
      });
      return suggestions.flatMap(({ placePrediction }) => placePrediction ? [{
        label: placePrediction.text.toString(),
        value: {
          place_id: placePrediction.placeId,
          structured_formatting: {
            main_text: placePrediction.mainText?.toString() ?? placePrediction.text.toString(),
            secondary_text: placePrediction.secondaryText?.toString() ?? "",
          },
        },
        prediction: placePrediction,
      }] : []);
    } catch {
      if (request === query.current) setError("Address suggestions are unavailable. Try again.");
      return [];
    }
  }

  async function selectPlace(option: PlaceOption | null) {
    const request = ++selection.current;
    session.current = undefined;
    setError("");
    if (!option) {
      onChange(null);
      return;
    }
    if (!option.prediction || typeof option.value === "string") return;

    setResolving(true);
    try {
      const place = option.prediction.toPlace();
      await place.fetchFields({ fields: ["formattedAddress", "location"] });
      if (request !== selection.current) return;
      if (!place.location) throw new Error("Missing place coordinates");
      onChange({
        label: option.label,
        value: option.value,
        formattedAddress: place.formattedAddress ?? option.label,
        location: place.location.toJSON(),
      });
    } catch {
      if (request === selection.current) setError("Could not load this address. Select it again.");
    } finally {
      if (request === selection.current) setResolving(false);
    }
  }

  return (
    <>
      <AsyncSelect<PlaceOption, false>
        {...inputProps}
        components={{ MenuList: PlacesMenuList, ...inputProps.components }}
        getOptionValue={({ value }) => typeof value === "string" ? value : value.place_id}
        isDisabled={!apiKey || resolving || inputProps.isDisabled}
        isLoading={resolving || inputProps.isLoading}
        loadOptions={loadOptions}
        onChange={selectPlace}
      />
      {error && <p role="alert" className="mt-1 text-sm text-red-600">{error}</p>}
    </>
  );
}
