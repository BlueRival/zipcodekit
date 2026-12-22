# Add a feature or change a function

1. Take or open the issue, then make a branch from `main` named `<issue number>-<short name>`.
2. Write the test first, in `test/unit`, and see it fail. Use `fast-check` for a function that takes arbitrary data.
3. Change the code in `src`. The rules in CONTRIBUTING.md "Build and test" hold.
4. A change to a public type: add a use to `test/consumer/use.cts` and `test/consumer/use.mts`, and a wrong use that
   must not compile to `test/consumer/misuse/misuse.mts`, marked `// does not compile:`.
5. Update README.md when what the package does changes.
6. Run the five commands in AGENTS.md. Coverage may not drop; commit the updated `.github/metrics.json`.
7. Open a draft pull request. Scope: `minor` for a new function or option, `major` when existing code can break.
