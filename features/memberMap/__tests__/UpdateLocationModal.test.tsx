import { importLibrary } from "@googlemaps/js-api-loader";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import UpdateLocationModal from "@/features/memberMap/UpdateLocationModal";

jest.mock("@googlemaps/js-api-loader", () => ({
  importLibrary: jest.fn(),
  setOptions: jest.fn(),
}));

const mockPush = jest.fn();
jest.mock("next/router", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const originalFetch = global.fetch;
const originalKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

afterEach(() => {
  global.fetch = originalFetch;
  if (originalKey === undefined) {
    delete process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  } else {
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = originalKey;
  }
});

test("saves the selected modern Places address and coordinates from the location modal", async () => {
  process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key";
  const coordinates = { lat: 47.606, lng: -122.332 };
  const fetchFields = jest.fn().mockResolvedValue(undefined);
  jest.mocked(importLibrary).mockResolvedValue({
    AutocompleteSessionToken: class {},
    AutocompleteSuggestion: {
      fetchAutocompleteSuggestions: jest.fn().mockResolvedValue({
        suggestions: [{
          placePrediction: {
            placeId: "seattle",
            text: "Seattle",
            toPlace: () => ({
              fetchFields,
              formattedAddress: "Seattle, WA, USA",
              location: { toJSON: () => coordinates },
            }),
          },
        }],
      }),
    },
  } as unknown as google.maps.PlacesLibrary);
  global.fetch = jest.fn()
    .mockResolvedValueOnce({
      ok: true,
      json: async () => ({ authenticated: true, user: { email: "member@example.com" } }),
    })
    .mockResolvedValueOnce({ ok: true, json: async () => ({}) });
  const onClose = jest.fn();
  render(<UpdateLocationModal isOpen onClose={onClose} />);

  fireEvent.change(await screen.findByRole("combobox", { name: "Location" }), {
    target: { value: "Seattle" },
  });
  fireEvent.click(await screen.findByRole("option", { name: "Seattle" }));
  await screen.findByText("Seattle");
  fireEvent.click(screen.getByRole("button", { name: "Save location" }));

  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(global.fetch).toHaveBeenLastCalledWith("/api/member/update-location", expect.objectContaining({
    method: "POST",
    body: JSON.stringify({
      location: "Seattle, WA, USA",
      latitude: coordinates.lat,
      longitude: coordinates.lng,
    }),
  }));
  expect(fetchFields).toHaveBeenCalledTimes(1);
  expect(mockPush).toHaveBeenCalledWith("/?focus=self&lat=47.606&lng=-122.332");
});
