
import React from "react";
import '../styles/landing.css';
import { useEffect, useState } from 'react';
import { apiRequest } from '../lib/api';
import {
  ArrowRight,
  GitBranch,
  Network,
  Code2,
  Database,
  Sparkles,
  ShieldCheck,
  Search,
  Zap,
  GitPullRequest,
  Menu,
  CheckCircle2,
  ChevronRight,
} from "lucide-react";

const features = [
  {
    icon: Network,
    title: "Understand Your Codebase",
    description:
      "Explore your entire application and understand how different parts work together.",
  },
  {
    icon: Code2,
    title: "API Intelligence",
    description:
      "Discover APIs, understand their connections and explore how your application communicates.",
  },
  {
    icon: Database,
    title: "Database Insights",
    description:
      "Visualize database relationships and understand how information flows through your application.",
  },
  {
    icon: GitBranch,
    title: "Dependency Mapping",
    description:
      "See how files, functions and modules connect through an interactive visual map.",
  },
  {
    icon: Zap,
    title: "Change Impact Analysis",
    description:
      "Understand what could be affected before making changes to your code.",
  },
  {
    icon: GitPullRequest,
    title: "Pull Request Insights",
    description:
      "Review code changes, discover potential risks and get useful testing suggestions.",
  },
];

const steps = [
  {
    number: "01",
    title: "Connect your repository",
    description:
      "Connect your GitHub account and select the repository you want to explore.",
  },
  {
    number: "02",
    title: "Let TraceNest understand",
    description:
      "TraceNest analyzes your code, APIs, database models and application architecture.",
  },
  {
    number: "03",
    title: "Explore with confidence",
    description:
      "Ask questions, discover connections and understand the impact of your changes.",
  },
];

function Logo() {
  return (
    <a href="#" className="flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-600 text-white">
        <Network size={21} strokeWidth={2.2} />
      </div>
      <span className="text-xl font-bold tracking-tight text-neutral-950">
        TraceNest
      </span>
    </a>
  );
}

function DashboardPreview() {
      const [stats, setStats] = useState(null);

  useEffect(() => {
    apiRequest('/api/health/stats')
      .then(setStats)
      .catch(() => setStats(null));
  }, []);
  return (
    <div className="relative mx-auto w-full max-w-5xl">
      <div className="absolute -inset-8 rounded-[40px] bg-violet-200/30 blur-3xl" />

      <div className="relative overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-2xl shadow-neutral-300/40">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div className="flex items-center gap-2">
            <div className="flex gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-red-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400" />
              <span className="h-2.5 w-2.5 rounded-full bg-green-400" />
            </div>
            <span className="ml-3 text-xs font-medium text-neutral-500">
              tracenest.app / overview
            </span>
          </div>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-700">
            Analysis complete
          </span>
        </div>

        <div className="grid min-h-[390px] grid-cols-1 md:grid-cols-[190px_1fr]">
          <aside className="hidden border-r border-neutral-100 p-4 md:block">
            <p className="mb-4 text-[10px] font-semibold uppercase tracking-widest text-neutral-400">
              Workspace
            </p>
            {["Overview", "Codebase", "API Explorer", "Dependencies", "Database", "Impact Analysis"].map(
              (item, index) => (
                <div
                  key={item}
                  className={`mb-1 flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs ${
                    index === 0
                      ? "bg-violet-50 font-semibold text-violet-700"
                      : "text-neutral-500"
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {item}
                </div>
              )
            )}
          </aside>

          <main className="p-5 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs text-neutral-400">Your workspace</p>
                <h3 className="mt-1 text-lg font-bold text-neutral-900">
                  Project Overview
                </h3>
              </div>
              <span className="flex items-center gap-1.5 rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-600">
                <GitBranch size={14} /> tracenest-demo
              </span>
            </div>

                        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                [stats ? stats.filesAnalyzed : '—', 'Files analyzed'],
                [stats ? stats.apisDiscovered : '—', 'APIs discovered'],
                [stats ? stats.dbModels : '—', 'Database models'],
                [stats ? stats.connections : '—', 'Connections'],
              ].map(([value, label]) => (
                <div
                  key={label}
                  className="rounded-xl border border-neutral-100 bg-neutral-50/70 p-3"
                >
                  <p className="text-xl font-bold text-neutral-900">{value}</p>
                  <p className="mt-1 text-[10px] text-neutral-500">{label}</p>
                </div>
              ))}
            </div>

            <div className="mt-5 rounded-xl border border-neutral-100 p-4">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-neutral-800">
                  Application architecture
                </p>
                <span className="text-[10px] text-violet-600">Explore graph ↗</span>
              </div>

              <div className="mt-6 flex items-center justify-center gap-3 sm:gap-7">
                <div className="space-y-3">
                  {["Frontend", "Backend"].map((item) => (
                    <div key={item} className="flex items-center gap-2 rounded-lg border border-neutral-200 px-3 py-2 text-[10px] font-medium text-neutral-600">
                      <Code2 size={14} className="text-violet-500" />
                      {item}
                    </div>
                  ))}
                </div>

                <div className="flex flex-col items-center gap-1 text-violet-400">
                  <span className="h-px w-8 bg-violet-300 sm:w-14" />
                  <Network size={22} />
                  <span className="h-px w-8 bg-violet-300 sm:w-14" />
                </div>

                <div className="space-y-3">
                  {["APIs", "Services"].map((item) => (
                    <div key={item} className="flex items-center gap-2 rounded-lg border border-violet-100 bg-violet-50/60 px-3 py-2 text-[10px] font-medium text-violet-700">
                      <GitBranch size={14} />
                      {item}
                    </div>
                  ))}
                </div>

                <div className="hidden items-center text-violet-400 sm:flex">
                  <span className="h-px w-10 bg-violet-300" />
                </div>

                <div className="hidden items-center gap-2 rounded-lg border border-neutral-200 px-3 py-3 text-[10px] font-medium text-neutral-600 sm:flex">
                  <Database size={15} className="text-blue-500" />
                  Database
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-lg bg-green-50 px-3 py-2.5 text-[10px] text-green-700">
              <CheckCircle2 size={14} />
              Your repository structure is ready to explore.
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

export default function Landing() {
  return (
    <div className="min-h-screen overflow-hidden bg-white font-sans text-neutral-900 selection:bg-violet-100 selection:text-violet-900">
      {/* Navbar */}
      <header className="sticky top-0 z-50 border-b border-neutral-100 bg-white/90 backdrop-blur-xl">
        <nav className="mx-auto flex h-[76px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <Logo />

          <div className="hidden items-center gap-8 text-sm font-medium text-neutral-500 md:flex">
            <a href="#features" className="transition hover:text-violet-600">Features</a>
            <a href="#how-it-works" className="transition hover:text-violet-600">How it works</a>
            <a href="#about" className="transition hover:text-violet-600">About</a>
          </div>

          <div className="flex items-center gap-3">
            <a href="/login" className="hidden text-sm font-semibold text-neutral-700 transition hover:text-violet-600 sm:block">
              Log in
            </a>
            <a
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700"
            >
              Get started <ArrowRight size={15} />
            </a>
          </div>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative px-5 pb-20 pt-20 sm:px-8 sm:pt-28">
        <div className="pointer-events-none absolute left-1/2 top-0 -z-0 h-[450px] w-[700px] -translate-x-1/2 rounded-full bg-violet-100/60 blur-[110px]" />

        <div className="relative mx-auto max-w-5xl text-center">
          <div className="mx-auto mb-7 inline-flex items-center gap-2 rounded-full border border-violet-100 bg-violet-50/70 px-4 py-2 text-xs font-semibold text-violet-700">
            <Sparkles size={14} />
            A smarter way to understand your code
            <ChevronRight size={13} />
          </div>

          <h1 className="mx-auto max-w-4xl text-4xl font-bold leading-[1.12] tracking-tight text-neutral-950 sm:text-6xl lg:text-[72px]">
            Your entire codebase.
            <span className="mt-2 block text-violet-600">
              Finally understood.
            </span>
          </h1>

          <p className="mx-auto mt-7 max-w-2xl text-base leading-8 text-neutral-500 sm:text-lg">
            Connect your repository, discover how everything works together
            and understand the impact of every change — all in one place.
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href="/register"
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-7 py-3.5 text-sm font-semibold text-white shadow-xl shadow-violet-200 transition hover:-translate-y-0.5 hover:bg-violet-700 sm:w-auto"
            >
              Get started for free <ArrowRight size={17} />
            </a>
            <a
              href="#how-it-works"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-7 py-3.5 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-50 sm:w-auto"
            >
              See how it works
            </a>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-5 text-xs text-neutral-400">
            <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> Understand your architecture</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> Explore API connections</span>
            <span className="flex items-center gap-1.5"><CheckCircle2 size={14} /> Analyze changes</span>
          </div>
        </div>

        <div className="relative mx-auto mt-20 max-w-6xl">
          <DashboardPreview />
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-t border-neutral-100 bg-neutral-50/60 px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-600">
              Everything connected
            </p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight text-neutral-950 sm:text-4xl">
              More than code search.
              <span className="block text-neutral-400">A complete picture.</span>
            </h2>
            <p className="mt-5 leading-7 text-neutral-500">
              Understand every layer of your application without jumping
              between multiple tools.
            </p>
          </div>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature, index) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="group rounded-2xl border border-neutral-200/80 bg-white p-7 transition duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-xl hover:shadow-neutral-200/50"
                >
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-violet-50 text-violet-600 transition group-hover:bg-violet-600 group-hover:text-white">
                    <Icon size={22} />
                  </div>
                  <h3 className="mt-6 text-lg font-bold text-neutral-900">
                    {feature.title}
                  </h3>
                  <p className="mt-3 text-sm leading-7 text-neutral-500">
                    {feature.description}
                  </p>
                  <div className="mt-5 flex items-center gap-1 text-xs font-semibold text-violet-600 opacity-0 transition group-hover:opacity-100">
                    Explore feature <ArrowRight size={13} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="px-5 py-24 sm:px-8">
        <div className="mx-auto max-w-7xl">
          <div className="mx-auto max-w-xl text-center">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-violet-600">
              Simple by design
            </p>
            <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
              Three steps. Complete clarity.
            </h2>
            <p className="mt-4 leading-7 text-neutral-500">
              Getting started with your codebase should be effortless.
            </p>
          </div>

          <div className="mt-16 grid gap-10 md:grid-cols-3">
            {steps.map((step) => (
              <div key={step.number} className="relative border-t border-neutral-200 pt-7">
                <span className="text-sm font-bold text-violet-600">{step.number}</span>
                <h3 className="mt-5 text-xl font-bold text-neutral-900">{step.title}</h3>
                <p className="mt-3 text-sm leading-7 text-neutral-500">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section id="about" className="px-5 pb-24 sm:px-8">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[28px] bg-neutral-950 px-7 py-16 text-center sm:px-16 sm:py-20">
          <div className="pointer-events-none absolute -right-20 -top-40 h-96 w-96 rounded-full bg-violet-600/30 blur-[100px]" />
          <div className="pointer-events-none absolute -bottom-40 -left-20 h-80 w-80 rounded-full bg-violet-500/20 blur-[100px]" />

          <div className="relative">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/10 text-violet-300">
              <Sparkles size={27} />
            </div>
            <h2 className="mx-auto mt-7 max-w-2xl text-3xl font-bold tracking-tight text-white sm:text-5xl">
              Stop guessing how your code works.
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-sm leading-7 text-neutral-400 sm:text-base">
              Start understanding your application, its connections and
              the impact of every change with TraceNest.
            </p>
            <a
              href="/register"
              className="mt-9 inline-flex items-center gap-2 rounded-xl bg-white px-7 py-3.5 text-sm font-bold text-neutral-950 transition hover:bg-violet-50"
            >
              Explore TraceNest <ArrowRight size={17} />
            </a>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-neutral-100 px-5 py-9 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 sm:flex-row">
          <Logo />
          <p className="text-xs text-neutral-400">
            © {new Date().getFullYear()} TraceNest. Built for developers.
          </p>
          <div className="flex items-center gap-5 text-xs font-medium text-neutral-500">
            <a href="#features" className="hover:text-violet-600">Features</a>
            <a href="#about" className="hover:text-violet-600">About</a>
            <a href="https://github.com" target="_blank" rel="noreferrer" className="hover:text-violet-600">GitHub</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
