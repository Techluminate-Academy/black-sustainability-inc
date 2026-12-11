import React, { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import AddressAutocomplete from "../AddressAutocomplete";

it("keeps the edited address text when it clears the previous selection", () => {
  const onSelect = jest.fn();

  function TestForm() {
    const [address, setAddress] = useState("123 Main St");
    return (
      <AddressAutocomplete
        apiKey=""
        value={address}
        onSelect={(option) => {
          onSelect(option);
          setAddress(option?.label ?? "");
        }}
      />
    );
  }

  render(<TestForm />);
  const input = screen.getByRole("combobox");
  fireEvent.change(input, { target: { value: "123 Main S" } });

  expect(input).toHaveValue("123 Main S");
  expect(onSelect).toHaveBeenCalledWith(null);
});
