"use client";

import { Component, type ReactNode, Suspense } from "react";

/** Shows nothing while a model loads and a stand-in if it can't, so the ride goes on either way. */
export class ModelBoundary extends Component<{ standIn: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error("[workshop] model failed to load; using the stand-in", error);
  }
  render() {
    return this.state.failed ? this.props.standIn : <Suspense fallback={null}>{this.props.children}</Suspense>;
  }
}
