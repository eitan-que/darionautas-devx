// What the browser needs to build COBRO transactions. All of it is public
// chain data from the deployment record; the server passes it as props.
export type PublicDeployment = {
  network: "preprod" | "preview" | "mainnet";
  networkId: 0 | 1;
  settingsRef: { policyId: string; tokenName: string; address: string };
  treasury: string;
  paymentIntent: { policyId: string; scriptAddress: string };
};
