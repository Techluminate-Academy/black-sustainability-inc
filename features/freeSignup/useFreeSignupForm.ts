// features/freeSignup/useFreeSignupForm.ts

"use strict";

import { createElement, useState, useEffect } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import {
  FreeFormData,
  FormState,
  FormError,
  GooglePlacesOption,
  IndustryOption,
  FreeSubmissionPayload
} from "./types";
import AirtableUtils, { ExistingMightyMemberError } from "@/features/freeSignup/airtableUtils";
import { FALLBACK_INDUSTRY_OPTIONS } from "@/constants/industry-house-options";
import { uploadFile, sendToAirtable } from "./freeSignupService";

const submissionToastId = "join-map-submission";

export function useFreeSignupForm() {
  const [formState, setFormState] = useState<FormState>({
    data: {
      firstName: "",
      lastName: "",
      email: "",
      address: "",
      latitude: null,
      longitude: null,
      primaryIndustry: "",
      organizationName: "",
      bio: "",
      photo: null,
      logo: null,
      form: "",
      membershipStatusNotes: "Free",
      affiliatedEntity: ""
    },
    errors: [],
    isDirty: false,
    isSubmitting: false,
    isSubmitted: false,
    touched: []
  });

  const [industryOptions, setIndustryOptions] = useState<IndustryOption[]>(
    [...FALLBACK_INDUSTRY_OPTIONS]
  );

  // Load "Primary Industry House" options once
  useEffect(() => {
    (async () => {
      try {
        const metadata = await AirtableUtils.fetchTableMetadata();
        const field = metadata.find(
          (f: any) => f.fieldName === "PRIMARY INDUSTRY HOUSE"
        );
        if (!field?.options?.length) {
          return;
        }
        const filtered = field.options
          .filter((opt: any) => opt.name && opt.name !== "PRIMARY INDUSTRY HOUSE")
          .sort((a: any, b: any) => {
            const strip = (s: string) => s.replace(/^[^a-zA-Z]+/, "").trim();
            return strip(a.name).localeCompare(strip(b.name), "en", {
              sensitivity: "base",
            });
          })
          .map((o: any) => ({ id: o.id, name: o.name }));
        // Never replace the canonical fallback with an empty list — that makes
        // Join Map unsubmittable (Primary Industry House is required).
        if (filtered.length > 0) {
          setIndustryOptions(filtered);
        }
      } catch (err) {
        console.error("Error loading industry options:", err);
        // The canonical fallback options are already rendered. Metadata is an
        // enhancement and must never prevent a new member from registering.
      }
    })();
  }, []);

  const validateField = (field: keyof FreeFormData, value: any): string | null => {
    const stringValue = typeof value === 'number' ? value.toString() : value || "";
    
    switch (field) {
      case "email":
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(stringValue)) return "Enter a valid email.";
        if (!stringValue.trim()) return "Email is required.";
        return null;
      case "firstName":
        if (!stringValue.trim()) return "First name is required.";
        return null;
      case "lastName":
        if (!stringValue.trim()) return "Last name is required.";
        return null;
      case "address":
        if (!stringValue.trim()) return "Address is required.";
        if (formState.data.latitude === null || formState.data.longitude === null) {
          return "Select a valid address from suggestions.";
        }
        return null;
      case "primaryIndustry":
        if (!stringValue) return "Primary industry is required.";
        return null;
      case "photo":
        if (!value) return "Profile photo is required.";
        return null;
      case "logo":
        // Logo is optional
        return null;
      default:
        return null;
    }
  };

  const validate = (fieldsToValidate?: Array<keyof FreeFormData>): boolean => {
    const newErrors: FormError[] = [];
    const requiredFields: (keyof FreeFormData)[] = fieldsToValidate || [
      "firstName",
      "lastName",
      "email",
      "address",
      "primaryIndustry",
      "photo"
    ];

    requiredFields.forEach(field => {
      const error = validateField(field, formState.data[field] || "");
      if (error) {
        newErrors.push({ field, message: error });
      }
    });

    setFormState(prev => ({
      ...prev,
      errors: newErrors,
      touched: Array.from(new Set([...prev.touched, ...requiredFields])),
    }));

    return newErrors.length === 0;
  };

  const handleAddressSelect = async (val: GooglePlacesOption | null): Promise<void> => {
    if (!val) {
      setFormState(prev => ({
        ...prev,
        data: {
          ...prev.data,
          address: "",
          latitude: null,
          longitude: null
        },
        touched: Array.from(new Set([...prev.touched, "address"])),
        errors: prev.errors.filter(error => error.field !== "address")
      }));
      return;
    }

    setFormState(prev => ({
      ...prev,
      data: {
        ...prev.data,
        address: val.label,
        latitude: val.latitude ?? null,
        longitude: val.longitude ?? null
      },
      touched: Array.from(new Set([...prev.touched, "address"])),
      errors:
        val.latitude == null || val.longitude == null
          ? [
              ...prev.errors.filter(error => error.field !== "address"),
              { field: "address", message: "Select a valid address from suggestions." }
            ]
          : prev.errors.filter(error => error.field !== "address")
    }));
  };

  const handleFieldChange = (field: keyof FreeFormData, value: string): void => {
    // Validate the field immediately
    const error = validateField(field, value);

    setFormState(prev => {
      // Remove any previous error for this field
      const filteredErrors = prev.errors.filter(e => e.field !== field);
      // Add new error if present
      const newErrors = error
        ? [...filteredErrors, { field, message: error }]
        : filteredErrors;

      return {
        ...prev,
        data: { ...prev.data, [field]: value },
        touched: Array.from(new Set([...prev.touched, field])),
        isDirty: true,
        errors: newErrors,
      };
    });
  };

  const handleFileChange = async (field: keyof FreeFormData, file: File | null): Promise<void> => {
    // Clear any existing errors for this field
    setFormState(prev => ({
      ...prev,
      errors: prev.errors.filter(e => e.field !== field)
    }));

    if (!file) {
      setFormState(prev => ({
        ...prev,
        data: {
          ...prev.data,
          [field]: null,
          [`${field}Url`]: undefined
        },
        touched: Array.from(new Set([...prev.touched, field]))
      }));
      return;
    }

    // Validate file type
    const validTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setFormState(prev => ({
        ...prev,
        errors: [...prev.errors, {
          field,
          message: "Please upload a valid image file (JPEG, PNG, GIF, or WEBP)"
        }]
      }));
      return;
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024;
    if (file.size > maxSize) {
      setFormState(prev => ({
        ...prev,
        errors: [...prev.errors, {
          field,
          message: "File size must be less than 5MB"
        }]
      }));
      return;
    }

    setFormState(prev => ({
      ...prev,
      data: { ...prev.data, [field]: file },
      touched: Array.from(new Set([...prev.touched, field]))
    }));
  };

  const handleSubmit = async (): Promise<void> => {
    if (formState.isSubmitting) return;
    if (!validate()) {
      toast.error("Check the highlighted fields and try again.", { id: submissionToastId });
      return;
    }

    setFormState(prev => ({ ...prev, isSubmitting: true, errors: [] }));
    toast.loading("Submitting your map listing…", { id: submissionToastId });

    try {
      let photoUrl: string | undefined = undefined;
      let logoUrl: string | undefined = undefined;

      if (formState.data.photo) {
        photoUrl = await uploadFile(formState.data.photo);
      }
      if (formState.data.logo) {
        logoUrl = await uploadFile(formState.data.logo);
      }
      
      const submissionData: FreeSubmissionPayload = {
        ...formState.data,
        photoUrl,
        logoUrl,
      };

      await sendToAirtable(submissionData);

      setFormState(prev => ({ ...prev, isSubmitting: false, isSubmitted: true }));
      toast.success("Your map listing was submitted.", { id: submissionToastId });
    } catch (error) {
      if (error instanceof ExistingMightyMemberError) {
        setFormState(prev => ({
          ...prev,
          isSubmitting: false,
          errors: [{ field: "email", message: error.message }],
        }));
        toast.error(
          createElement("span", null,
            "This email already has map access. ",
            createElement(Link, { href: "/signin", className: "font-semibold underline" }, "Sign in to the map")
          ),
          { id: submissionToastId, duration: 10000 }
        );
        return;
      }

      console.error("Submission failed:", error);
      const message = "We couldn’t submit your map listing. Please try again.";
      setFormState(prev => ({
        ...prev,
        isSubmitting: false,
        errors: [{ field: "form", message }],
      }));
      toast.error(message, { id: submissionToastId });
    }
  };

  return {
    formData: formState.data,
    errors: Object.fromEntries(
      formState.errors.map(error => [error.field, error.message])
    ) as Partial<Record<keyof FreeFormData, string>>,
    industryOptions,
    isSubmitting: formState.isSubmitting,
    isSubmitted: formState.isSubmitted,
    handleFieldChange,
    handleFileChange,
    handleAddressSelect,
    handleSubmit,
    touched: formState.touched,
    validate,
  };
}
