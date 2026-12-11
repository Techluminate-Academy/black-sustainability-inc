// pages/join-map/index.tsx

import React, { useState } from "react";
import Head from "next/head";
import Link from "next/link";
import FreeSignupFormContainer from "@/features/freeSignup/FreeSignupFormContainer";

const JoinMapPage: React.FC = () => {
  const [showSignup, setShowSignup] = useState(false);

  return (
    <>
      <Head>
        <title>Join the Map - Black Sustainability Network</title>
        <meta name="description" content="Sign in with your Mighty Networks email or create a new listing on the Black Sustainability Network map." />
        <meta name="robots" content="index, follow" />
        <link rel="canonical" href="https://maps.blacksustainability.org/join-map" />
        
        {/* Open Graph */}
        <meta property="og:title" content="Join the Map - Black Sustainability Network" />
        <meta property="og:description" content="Add yourself to the global directory of Black-led sustainability organizations and practitioners." />
        <meta property="og:image" content="https://maps.blacksustainability.org/default-logo.png" />
        <meta property="og:url" content="https://maps.blacksustainability.org/join-map" />
        <meta property="og:type" content="website" />
        
        {/* Twitter Card */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Join the Map - Black Sustainability Network" />
        <meta name="twitter:description" content="Add yourself to the global directory of Black-led sustainability organizations and practitioners." />
        <meta name="twitter:image" content="https://maps.blacksustainability.org/default-logo.png" />
      </Head>
      <main className="min-h-screen bg-gray-100 py-12">
        <section className="mx-4 rounded-lg bg-white p-6 shadow-lg sm:mx-auto sm:max-w-xl sm:p-8">
          <h1 className="text-2xl font-semibold text-gray-900">BSN Member Map</h1>
          <p className="mt-2 text-gray-700">
            BSN members on Mighty Networks already have access to the map platform. Use the email you joined with to sign in. If your pin is missing, you can add your location after signing in.
          </p>
          <Link
            href="/signin"
            className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-green-700 px-5 py-2 font-semibold text-white hover:bg-green-800"
          >
            Sign in with your email
          </Link>
          {!showSignup && (
            <button
              type="button"
              onClick={() => setShowSignup(true)}
              className="mt-5 block min-h-[44px] font-medium text-green-800 underline"
            >
              New to Mighty Networks? Create a map listing
            </button>
          )}
        </section>
        {showSignup && <FreeSignupFormContainer />}
      </main>
    </>
  );
};

export default JoinMapPage;
