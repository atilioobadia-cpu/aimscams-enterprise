$docs = Get-ChildItem -Path "C:\Users\atili\aimscams-source\docs\cams-intelligence\Reports" -Recurse -Filter "*.md"
$count = 0
foreach ($doc in $docs) {
    $content = Get-Content $doc.FullName
    $inControls = $false
    $inCols = $false
    $filters = @()
    $columns = @()
    foreach ($line in $content) {
        if ($line -match "Controls observed:") { $inControls = $true; $inCols = $false; continue }
        if ($line -match "Table columns observed") { $inControls = $false; $inCols = $true; continue }
        if ($line -match "^## ") { $inControls = $false; $inCols = $false; continue }
        if ($inControls -and $line -match "^\s+- ") {
            $raw = $line.Trim() -replace "^- "
            # Extract label before combobox/button/menu
            $filter = $raw
            if ($filter -match "^(.+?)\s+(combobox|button|menu)") {
                $filter = $matches[1].Trim()
            }
            # Remove backticks
            $filter = $filter -replace '``', ''
            $filter = $filter.Trim()
            if ($filter -and $filter -notmatch "Submit|Clear|Download|haspopup") {
                $filters += $filter
            }
        }
        if ($inCols -and $line -match "^\d+\. ") {
            $col = $line.Trim() -replace "^\d+\. " -replace " \(Show Filter Menu\)" -replace " \(with Show Filter Menu\)"
            $columns += $col.Trim()
        }
    }
    
    $title = ""
    foreach ($line in $content) {
        if ($line -match 'Heading.*`(.*)`') {
            $title = $matches[1]
            break
        }
    }
    if (-not $title) { $title = $doc.BaseName }
    
    $baseName = $doc.BaseName -replace "^\d+-" -replace "-report$"
    $parts = $baseName -split "-"
    $pascalName = ($parts | ForEach-Object { $_.Substring(0,1).ToUpper() + $_.Substring(1) }) -join ""
    $pageName = "${pascalName}ReportPage"
    
    $filePath = "src/accounts/$pageName.tsx"
    if (-not (Test-Path $filePath)) {
        continue
    }
    
    $allFilters = $filters + @("Submit", "Clear")
    
    $filterStr = ($allFilters | ForEach-Object { "    `"$($_)`"" }) -join ",`n"
    $colStr = ($columns | ForEach-Object { "    `"$($_)`"" }) -join ",`n"
    
    if ($columns.Count -eq 0) {
        $colStr = '    "No data available"'
    }
    
    $pageContent = "import ReportPage from './ReportPage';`nexport default function $pageName() {`n  return <ReportPage title=`"$title`" filters={[`n$filterStr`n  ]} columns={[`n$colStr`n  ]} />;`n}`n"
    
    Set-Content -Path $filePath -Value $pageContent
    $count++
}
Write-Host "Updated $count report pages"