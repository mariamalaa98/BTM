// Stand-in for '@microsoft/power-apps/app' in the e2e build.
export async function getContext() {
  return {
    user: {
      fullName: 'E2E Tester',
      userPrincipalName: 'e2e.tester@example.com',
      objectId: 'e2e0000a-0000-4000-8000-000000000001',
    },
  };
}
