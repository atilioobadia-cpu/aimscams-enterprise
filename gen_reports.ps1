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
            $filter = $line.Trim() -replace "^- "
            $filters += $filter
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
    
    $baseName = $doc.BaseName -replace "^\d+-"
    $parts = $baseName -split "-"
    $pascalName = ($parts | ForEach-Object { $_.Substring(0,1).ToUpper() + $_.Substring(1) }) -join ""
    $pageName = "${pascalName}ReportPage"
    
    $filterStr = ($filters | ForEach-Object { "    `"$_`"" }) -join ",`n"
    $colStr = ($columns | ForEach-Object { "    `"$_`"" }) -join ",`n"
    
    $pageContent = "import ReportPage from './ReportPage';`nexport default function $pageName() {`n  return <ReportPage title=`"$title`" filters={[`n$filterStr`n  ]} columns={[`n$colStr`n  ]} />;`n}`n"
    
    Set-Content -Path "src/accounts/$pageName.tsx" -Value $pageContent
    $count++
}
Write-Host "Generated $count report pages"