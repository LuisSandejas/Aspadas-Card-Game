/// <reference types="vite/client" />

declare module "@warlord" {
  const WarlordWorker: { new (): Worker };
  export default WarlordWorker;
}
