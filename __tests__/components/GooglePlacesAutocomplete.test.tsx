import { importLibrary } from "@googlemaps/js-api-loader";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import GooglePlacesAutocomplete from "@/components/common/GooglePlacesAutocomplete";

jest.mock("@googlemaps/js-api-loader", () => ({
  importLibrary: jest.fn(),
  setOptions: jest.fn(),
}));

test("selects a modern Places prediction and returns its coordinates", async () => {
  const location = { lat: 47.606, lng: -122.332 };
  const fetchFields = jest.fn().mockResolvedValue(undefined);
  const toPlace = jest.fn().mockReturnValue({
    fetchFields,
    formattedAddress: "Seattle, WA, USA",
    location: { toJSON: () => location },
  });
  const fetchAutocompleteSuggestions = jest.fn().mockResolvedValue({
    suggestions: [{ placePrediction: { placeId: "seattle", text: "Seattle", toPlace } }],
  });
  jest.mocked(importLibrary).mockResolvedValue({
    AutocompleteSuggestion: { fetchAutocompleteSuggestions },
    AutocompleteSessionToken: class {},
  } as unknown as google.maps.PlacesLibrary);
  const onChange = jest.fn();
  render(<GooglePlacesAutocomplete apiKey="test-key" selectProps={{ onChange }} />);

  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Seattle" } });
  fireEvent.click(await screen.findByRole("option", { name: "Seattle" }));

  await waitFor(() => expect(onChange).toHaveBeenCalledWith(expect.objectContaining({
    formattedAddress: "Seattle, WA, USA",
    location,
    value: expect.objectContaining({ place_id: "seattle" }),
  })));
  expect(fetchAutocompleteSuggestions).toHaveBeenCalledWith(expect.objectContaining({
    input: "Seattle",
    sessionToken: expect.any(Object),
  }));
  expect(fetchFields).toHaveBeenCalledWith({ fields: ["formattedAddress", "location"] });
});

test("shows an error when Google rejects autocomplete", async () => {
  jest.mocked(importLibrary).mockResolvedValue({
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions: jest.fn().mockRejectedValue(new Error("PERMISSION_DENIED")),
    },
    AutocompleteSessionToken: class {},
  } as unknown as google.maps.PlacesLibrary);
  const onChange = jest.fn();
  render(<GooglePlacesAutocomplete apiKey="test-key" selectProps={{ onChange }} />);

  fireEvent.change(screen.getByRole("combobox"), { target: { value: "Seattle" } });

  expect(await screen.findByRole("alert")).toHaveTextContent("Address suggestions are unavailable");
  expect(onChange).not.toHaveBeenCalled();
});
