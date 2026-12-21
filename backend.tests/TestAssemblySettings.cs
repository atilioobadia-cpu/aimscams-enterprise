using Xunit;

// The API integration tests replace the application's DbContext and identity
// services at startup. Running those factories in parallel can leak process-wide
// host state between tests even when each test has a unique database name.
[assembly: CollectionBehavior(DisableTestParallelization = true)]
