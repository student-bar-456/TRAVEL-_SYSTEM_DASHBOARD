import { tourismFlowCSV, flightAnalyticsCSV, hotelReviewsCSV } from './mock_data.js';

// State Management
const state = {
  activeView: 'dashboard',
  activeDatasetName: 'tourism',
  rawData: [],
  headers: [],
  dataTypes: {},
  processedData: [],
  
  currentPage: 1,
  pageSize: 10,
  sortColumn: null,
  sortDirection: 'asc',
  searchQuery: '',

  chartInstance: null,
  activeChartType: 'bar',
  selectedXColumn: '',
  selectedYColumn: '',
  selectedGroupColumn: '',

  filters: {},
};

// DOM Elements
const elements = {
  sidebarItems: document.querySelectorAll('.nav-item'),
  views: document.querySelectorAll('.view-panel'),
  datasetSelect: document.getElementById('dataset-select'),
  fileInput: document.getElementById('file-upload'),
  
  stat1Title: document.getElementById('stat1-title'),
  stat1Value: document.getElementById('stat1-value'),
  stat1Desc: document.getElementById('stat1-desc'),
  stat2Title: document.getElementById('stat2-title'),
  stat2Value: document.getElementById('stat2-value'),
  stat2Desc: document.getElementById('stat2-desc'),
  stat3Title: document.getElementById('stat3-title'),
  stat3Value: document.getElementById('stat3-value'),
  stat3Desc: document.getElementById('stat3-desc'),
  stat4Title: document.getElementById('stat4-title'),
  stat4Value: document.getElementById('stat4-value'),
  stat4Desc: document.getElementById('stat4-desc'),

  chartTypeBtns: document.querySelectorAll('.chart-btn'),
  xSelect: document.getElementById('x-select'),
  ySelect: document.getElementById('y-select'),
  groupSelect: document.getElementById('group-select'),
  filterContainer: document.getElementById('filter-container'),

  tableSearch: document.getElementById('table-search'),
  tableHeaders: document.getElementById('table-headers'),
  tableBody: document.getElementById('table-body'),
  tableInfo: document.getElementById('table-info'),
  prevPageBtn: document.getElementById('prev-page'),
  nextPageBtn: document.getElementById('next-page'),
  pageNumberGroup: document.getElementById('page-numbers'),

  insightsList: document.getElementById('insights-list'),
  correlationMatrixContainer: document.getElementById('correlation-matrix'),
  matrixHeader: document.getElementById('matrix-header'),
};

window.addEventListener('DOMContentLoaded', () => {
  setupNavigation();
  setupDatasetSelectors();
  setupChartConfig();
  setupTableControls();
  setupDragAndDrop();
  loadDataset('tourism');
});

function setupNavigation() {
  elements.sidebarItems.forEach(item => {
    item.addEventListener('click', () => {
      const targetView = item.getAttribute('data-view');
      if (!targetView) return;

      elements.sidebarItems.forEach(i => i.classList.remove('active'));
      item.classList.add('active');

      elements.views.forEach(view => {
        view.classList.remove('active');
        if (view.id === `${targetView}-view`) {
          view.classList.add('active');
        }
      });

      state.activeView = targetView;
      
      if (targetView === 'dashboard') {
        renderChart();
      } else if (targetView === 'table') {
        renderTable();
      } else if (targetView === 'insights') {
        renderInsights();
      }
    });
  });
}

function setupDatasetSelectors() {
  elements.datasetSelect.addEventListener('change', (e) => {
    loadDataset(e.target.value);
  });

  elements.fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
      handleCustomFileUpload(file);
    }
  });
}

function setupDragAndDrop() {
  window.addEventListener('dragover', (e) => {
    e.preventDefault();
    document.body.classList.add('drag-over');
  });

  window.addEventListener('dragleave', (e) => {
    e.preventDefault();
    if (e.clientX === 0 && e.clientY === 0) {
      document.body.classList.remove('drag-over');
    }
  });

  window.addEventListener('drop', (e) => {
    e.preventDefault();
    document.body.classList.remove('drag-over');
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith('.csv')) {
      handleCustomFileUpload(file);
    } else {
      alert('Please upload a valid CSV file.');
    }
  });
}

function setupChartConfig() {
  elements.chartTypeBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      elements.chartTypeBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeChartType = btn.getAttribute('data-type');
      renderChart();
    });
  });

  elements.xSelect.addEventListener('change', (e) => {
    state.selectedXColumn = e.target.value;
    renderChart();
  });

  elements.ySelect.addEventListener('change', (e) => {
    state.selectedYColumn = e.target.value;
    renderChart();
  });

  elements.groupSelect.addEventListener('change', (e) => {
    state.selectedGroupColumn = e.target.value;
    renderChart();
  });
}

function setupTableControls() {
  elements.tableSearch.addEventListener('input', (e) => {
    state.searchQuery = e.target.value.toLowerCase();
    state.currentPage = 1;
    applyFiltersAndSearch();
    renderTable();
  });

  elements.prevPageBtn.addEventListener('click', () => {
    if (state.currentPage > 1) {
      state.currentPage--;
      renderTable();
    }
  });

  elements.nextPageBtn.addEventListener('click', () => {
    const totalPages = Math.ceil(state.processedData.length / state.pageSize);
    if (state.currentPage < totalPages) {
      state.currentPage++;
      renderTable();
    }
  });
}

function handleCustomFileUpload(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    const csvContent = e.target.result;
    parseAndLoadCSV(csvContent, file.name);
    
    let customOption = elements.datasetSelect.querySelector('option[value="custom"]');
    if (!customOption) {
      customOption = document.createElement('option');
      customOption.value = 'custom';
      elements.datasetSelect.appendChild(customOption);
    }
    customOption.textContent = `📁 ${file.name}`;
    customOption.selected = true;
    state.activeDatasetName = 'custom';
  };
  reader.readAsText(file);
}

function loadDataset(name) {
  state.activeDatasetName = name;
  let csvContent = '';
  
  if (name === 'tourism') {
    csvContent = tourismFlowCSV;
  } else if (name === 'flight') {
    csvContent = flightAnalyticsCSV;
  } else if (name === 'hotel') {
    csvContent = hotelReviewsCSV;
  } else {
    return;
  }

  parseAndLoadCSV(csvContent, name);
}

function parseAndLoadCSV(csvString, datasetName) {
  const lines = csvString.split('\n').map(line => line.trim()).filter(line => line.length > 0);
  if (lines.length === 0) return;

  const rawHeaders = splitCSVLine(lines[0]);
  state.headers = rawHeaders.map(h => h.replace(/^["']|["']$/g, '').trim());

  const parsedRows = [];
  for (let i = 1; i < lines.length; i++) {
    const values = splitCSVLine(lines[i]);
    const row = {};
    state.headers.forEach((header, index) => {
      let val = values[index] !== undefined ? values[index].replace(/^["']|["']$/g, '').trim() : '';
      
      if (val === '') {
        row[header] = null;
      } else if (!isNaN(val)) {
        row[header] = Number(val);
      } else {
        row[header] = val;
      }
    });
    parsedRows.push(row);
  }

  state.rawData = parsedRows;

  state.dataTypes = {};
  state.headers.forEach(header => {
    let numericCount = 0;
    let nonNullCount = 0;
    
    state.rawData.forEach(row => {
      if (row[header] !== null) {
        nonNullCount++;
        if (typeof row[header] === 'number') {
          numericCount++;
        }
      }
    });

    state.dataTypes[header] = (numericCount / (nonNullCount || 1) > 0.7) ? 'numeric' : 'categorical';
  });

  populateConfigSelectors();
  setDefaultChartColumns();

  state.filters = {};
  state.searchQuery = '';
  state.sortColumn = null;
  state.sortDirection = 'asc';
  state.currentPage = 1;
  
  applyFiltersAndSearch();
  
  renderOverviewStats();
  renderChart();
  renderTable();
  renderInsights();
  buildFiltersPanel();
}

function splitCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' || char === "'") {
      inQuotes = !inQuotes;
    } else if (char === ',' && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  result.push(current);
  return result;
}

function populateConfigSelectors() {
  elements.xSelect.innerHTML = '';
  elements.ySelect.innerHTML = '';
  elements.groupSelect.innerHTML = '<option value="">None (Single Series)</option>';

  state.headers.forEach(header => {
    const typeLabel = state.dataTypes[header] === 'numeric' ? '🔢' : '🔤';
    
    const xOpt = document.createElement('option');
    xOpt.value = header;
    xOpt.textContent = `${typeLabel} ${header}`;
    elements.xSelect.appendChild(xOpt);

    const yOpt = document.createElement('option');
    yOpt.value = header;
    yOpt.textContent = `${typeLabel} ${header}`;
    elements.ySelect.appendChild(yOpt);

    if (state.dataTypes[header] === 'categorical') {
      const gOpt = document.createElement('option');
      gOpt.value = header;
      gOpt.textContent = `${typeLabel} ${header}`;
      elements.groupSelect.appendChild(gOpt);
    }
  });
}

function setDefaultChartColumns() {
  const numericCols = state.headers.filter(h => state.dataTypes[h] === 'numeric');
  const categoricalCols = state.headers.filter(h => state.dataTypes[h] === 'categorical');

  if (state.activeDatasetName === 'tourism') {
    state.selectedXColumn = 'Destination';
    state.selectedYColumn = 'Revenue_Billions';
    state.selectedGroupColumn = 'Year';
    state.activeChartType = 'bar';
  } else if (state.activeDatasetName === 'flight') {
    state.selectedXColumn = 'Month';
    state.selectedYColumn = 'Avg_Ticket_Price_USD';
    state.selectedGroupColumn = 'Carrier';
    state.activeChartType = 'line';
  } else if (state.activeDatasetName === 'hotel') {
    state.selectedXColumn = 'Traveler_Type';
    state.selectedYColumn = 'Price_Per_Night_USD';
    state.selectedGroupColumn = '';
    state.activeChartType = 'bar';
  } else {
    state.selectedXColumn = categoricalCols[0] || state.headers[0];
    state.selectedYColumn = numericCols[0] || state.headers[0];
    state.selectedGroupColumn = '';
    state.activeChartType = 'bar';
  }

  elements.xSelect.value = state.selectedXColumn;
  elements.ySelect.value = state.selectedYColumn;
  elements.groupSelect.value = state.selectedGroupColumn;

  elements.chartTypeBtns.forEach(btn => {
    btn.classList.remove('active');
    if (btn.getAttribute('data-type') === state.activeChartType) {
      btn.classList.add('active');
    }
  });
}

function buildFiltersPanel() {
  elements.filterContainer.innerHTML = '';
  
  const filterableCols = state.headers.filter(h => {
    const uniqueVals = [...new Set(state.rawData.map(row => row[h]))];
    return state.dataTypes[h] === 'categorical' && uniqueVals.length > 1 && uniqueVals.length <= 6;
  });

  if (filterableCols.length === 0) {
    elements.filterContainer.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem;">No filters available for this dataset.</p>';
    return;
  }

  filterableCols.forEach(col => {
    const uniqueVals = [...new Set(state.rawData.map(row => row[col]))].sort();
    
    const formGroup = document.createElement('div');
    formGroup.className = 'form-group';
    
    const label = document.createElement('label');
    label.className = 'form-label';
    label.textContent = `Filter by ${col}`;
    
    const select = document.createElement('select');
    select.className = 'form-select';
    select.innerHTML = `<option value="">All ${col}s</option>`;
    
    uniqueVals.forEach(val => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = val;
      select.appendChild(opt);
    });

    select.value = state.filters[col] || '';
    
    select.addEventListener('change', (e) => {
      if (e.target.value === '') {
        delete state.filters[col];
      } else {
        state.filters[col] = e.target.value;
      }
      state.currentPage = 1;
      applyFiltersAndSearch();
      
      renderOverviewStats();
      renderChart();
      renderTable();
      renderInsights();
    });

    formGroup.appendChild(label);
    formGroup.appendChild(select);
    elements.filterContainer.appendChild(formGroup);
  });
}

function applyFiltersAndSearch() {
  let data = [...state.rawData];
  
  Object.keys(state.filters).forEach(col => {
    const filterVal = state.filters[col];
    data = data.filter(row => String(row[col]) === String(filterVal));
  });

  if (state.searchQuery) {
    data = data.filter(row => {
      return state.headers.some(header => {
        const val = row[header];
        return val !== null && String(val).toLowerCase().includes(state.searchQuery);
      });
    });
  }

  if (state.sortColumn) {
    const isNumeric = state.dataTypes[state.sortColumn] === 'numeric';
    data.sort((a, b) => {
      let valA = a[state.sortColumn];
      let valB = b[state.sortColumn];
      
      if (valA === null) return 1;
      if (valB === null) return -1;
      
      if (isNumeric) {
        return state.sortDirection === 'asc' ? valA - valB : valB - valA;
      } else {
        return state.sortDirection === 'asc' 
          ? String(valA).localeCompare(String(valB)) 
          : String(valB).localeCompare(String(valA));
      }
    });
  }

  state.processedData = data;
}

function renderOverviewStats() {
  const dataset = state.processedData;
  if (dataset.length === 0) {
    updateStatCard(1, 'Total Records', '0', 'No data matches active filters');
    updateStatCard(2, 'Mean Value', '-', '-');
    updateStatCard(3, 'Peak Metric', '-', '-');
    updateStatCard(4, 'Quality Index', '-', '-');
    return;
  }

  updateStatCard(1, 'Dataset Records', dataset.length.toLocaleString(), `Out of ${state.rawData.length.toLocaleString()} total rows`);

  if (state.activeDatasetName === 'tourism') {
    const totalArrivals = dataset.reduce((sum, row) => sum + (Number(row.Arrivals_Millions) || 0), 0);
    const totalRev = dataset.reduce((sum, row) => sum + (Number(row.Revenue_Billions) || 0), 0);
    let maxRevRow = dataset[0];
    dataset.forEach(row => {
      if ((row.Revenue_Billions || 0) > (maxRevRow.Revenue_Billions || 0)) maxRevRow = row;
    });

    const avgStay = getMean(dataset, 'Avg_Stay_Days');

    updateStatCard(2, 'Global Tourism Receipts', `$${totalRev.toFixed(1)}B`, `Generated from arrivals`);
    updateStatCard(3, 'Top Economic Generator', maxRevRow.Destination, `$${maxRevRow.Revenue_Billions}B revenue (${maxRevRow.Year})`);
    updateStatCard(4, 'Average Visit Stay', `${avgStay.toFixed(1)} Days`, 'Across all tracked locations');
  } 
  else if (state.activeDatasetName === 'flight') {
    const avgPrice = getMean(dataset, 'Avg_Ticket_Price_USD');
    const avgDelay = getMean(dataset, 'Avg_Delay_Minutes');
    let maxPriceRow = dataset[0];
    dataset.forEach(row => {
      if ((row.Avg_Ticket_Price_USD || 0) > (maxPriceRow.Avg_Ticket_Price_USD || 0)) maxPriceRow = row;
    });
    const avgOnTime = getMean(dataset, 'On_Time_Percentage');

    updateStatCard(2, 'Average Ticket Cost', `$${Math.round(avgPrice)}`, 'Mean flight ticket price');
    updateStatCard(3, 'Peak Airfare Route', `${maxPriceRow.Route} (${maxPriceRow.Carrier})`, `$${maxPriceRow.Avg_Ticket_Price_USD} in ${maxPriceRow.Month}`);
    updateStatCard(4, 'Average Flight Delay', `${avgDelay.toFixed(1)} Mins`, `With ${avgOnTime.toFixed(1)}% Avg On-Time Rate`);
  } 
  else if (state.activeDatasetName === 'hotel') {
    const avgRating = getMean(dataset, 'Overall_Score');
    const avgPrice = getMean(dataset, 'Price_Per_Night_USD');
    const positives = dataset.filter(row => row.Review_Sentiment === 'Positive').length;
    const posPercent = (positives / dataset.length) * 100;
    let maxValRow = dataset[0];
    dataset.forEach(row => {
      if ((row.Overall_Score || 0) > (maxValRow.Overall_Score || 0)) maxValRow = row;
    });

    updateStatCard(2, 'Average Accom. Price', `$${Math.round(avgPrice)}/nt`, 'Mean room price across filters');
    updateStatCard(3, 'Top Rated Hotel', maxValRow.Hotel_Name, `Rated ${maxValRow.Overall_Score} in ${maxValRow.Destination}`);
    updateStatCard(4, 'Review Sentiment', `${posPercent.toFixed(0)}% Pos`, `${positives} positive feedback scores`);
  } 
  else {
    const numericCols = state.headers.filter(h => state.dataTypes[h] === 'numeric');
    if (numericCols.length > 0) {
      const keyCol = numericCols[0];
      const mean = getMean(dataset, keyCol);
      const max = dataset.reduce((m, r) => r[keyCol] > m ? r[keyCol] : m, -Infinity);
      const min = dataset.reduce((m, r) => r[keyCol] < m ? r[keyCol] : m, Infinity);

      updateStatCard(2, `Average ${keyCol}`, mean.toFixed(1), `Computed across ${dataset.length} records`);
      updateStatCard(3, `Maximum ${keyCol}`, max.toLocaleString(), `Peak recorded value`);
      updateStatCard(4, `Minimum ${keyCol}`, min.toLocaleString(), `Lowest recorded value`);
    } else {
      updateStatCard(2, 'Categorical Columns', state.headers.length - numericCols.length, 'No numeric columns available');
      updateStatCard(3, 'Missing Values', getMissingCellCount(dataset), 'Cells containing empty values');
      updateStatCard(4, 'Data Density', '100%', 'Clean parsed file structure');
    }
  }
}

function updateStatCard(num, title, val, desc) {
  elements[`stat${num}Title`].textContent = title;
  elements[`stat${num}Value`].textContent = val;
  elements[`stat${num}Desc`].textContent = desc;
}

function renderChart() {
  const canvas = document.getElementById('analytics-chart');
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  const data = state.processedData;

  if (state.chartInstance) {
    state.chartInstance.destroy();
    state.chartInstance = null;
  }

  if (data.length === 0) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#9ca3af';
    ctx.textAlign = 'center';
    ctx.font = '16px Inter';
    ctx.fillText('No data available to plot matching the current filters.', canvas.width / 2, canvas.height / 2);
    return;
  }

  const xCol = state.selectedXColumn;
  const yCol = state.selectedYColumn;
  const groupCol = state.selectedGroupColumn;

  if (!xCol || !yCol) return;

  let chartDataConfig = {};
  
  if (state.activeChartType === 'scatter') {
    const points = [];
    data.forEach(row => {
      const xVal = Number(row[xCol]);
      const yVal = Number(row[yCol]);
      if (!isNaN(xVal) && !isNaN(yVal)) {
        points.push({ x: xVal, y: yVal, label: row[state.headers[0]] || '' });
      }
    });

    chartDataConfig = {
      datasets: [{
        label: `${yCol} vs ${xCol}`,
        data: points,
        backgroundColor: 'rgba(20, 184, 166, 0.7)',
        borderColor: '#2dd4bf',
        borderWidth: 1.5,
        pointRadius: 6,
        pointHoverRadius: 8
      }]
    };
  } 
  else {
    const xUniqueVals = [...new Set(data.map(row => String(row[xCol])))];
    
    if (groupCol) {
      const groupUniqueVals = [...new Set(data.map(row => String(row[groupCol])))];
      
      const datasets = groupUniqueVals.map((grpVal, index) => {
        const grpData = xUniqueVals.map(xVal => {
          const matchedRows = data.filter(row => String(row[xCol]) === xVal && String(row[groupCol]) === grpVal);
          
          if (state.dataTypes[yCol] === 'numeric') {
            return matchedRows.length > 0 ? getMean(matchedRows, yCol) : 0;
          } else {
            return matchedRows.length;
          }
        });

        const hue = (index * (360 / groupUniqueVals.length)) % 360;
        const color = `hsla(${hue}, 70%, 55%, 0.8)`;
        const borderColor = `hsla(${hue}, 70%, 55%, 1)`;

        return {
          label: grpVal,
          data: grpData,
          backgroundColor: color,
          borderColor: borderColor,
          borderWidth: 2,
          fill: state.activeChartType === 'line' ? false : true,
          tension: 0.3
        };
      });

      chartDataConfig = {
        labels: xUniqueVals,
        datasets: datasets
      };
    } 
    else {
      const seriesData = xUniqueVals.map(xVal => {
        const matchedRows = data.filter(row => String(row[xCol]) === xVal);
        if (state.dataTypes[yCol] === 'numeric') {
          return getMean(matchedRows, yCol);
        } else {
          return matchedRows.length;
        }
      });

      const gradTeal = ctx.createLinearGradient(0, 0, 0, 400);
      gradTeal.addColorStop(0, 'rgba(20, 184, 166, 0.4)');
      gradTeal.addColorStop(1, 'rgba(20, 184, 166, 0.02)');

      chartDataConfig = {
        labels: xUniqueVals,
        datasets: [{
          label: `Average ${yCol}`,
          data: seriesData,
          backgroundColor: state.activeChartType === 'line' ? gradTeal : 'rgba(20, 184, 166, 0.65)',
          borderColor: '#2dd4bf',
          borderWidth: 2,
          fill: true,
          tension: 0.35,
          pointBackgroundColor: '#2dd4bf',
          pointHoverRadius: 6
        }]
      };
    }
  }

  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: '#e5e7eb',
          font: { family: 'Inter', size: 12 }
        }
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.85)',
        titleColor: '#ffffff',
        bodyColor: '#e5e7eb',
        borderColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        padding: 12,
        cornerRadius: 8,
        displayColors: true,
        callbacks: {
          label: function(context) {
            let label = context.dataset.label || '';
            if (label) label += ': ';
            
            if (context.parsed.y !== undefined) {
              const val = context.parsed.y;
              label += typeof val === 'number' ? val.toFixed(1) : val;
            } else if (context.parsed.x !== undefined && context.parsed.y !== undefined) {
              label += `(${context.parsed.x.toFixed(1)}, ${context.parsed.y.toFixed(1)})`;
              if (context.raw.label) label += ` - ${context.raw.label}`;
            }
            return label;
          }
        }
      }
    },
    scales: {
      x: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { 
          color: '#9ca3af',
          font: { family: 'Inter', size: 10 }
        }
      },
      y: {
        grid: { color: 'rgba(255, 255, 255, 0.05)' },
        ticks: { 
          color: '#9ca3af',
          font: { family: 'Inter', size: 10 }
        }
      }
    }
  };

  state.chartInstance = new Chart(canvas, {
    type: state.activeChartType,
    data: chartDataConfig,
    options: commonOptions
  });
}

function renderTable() {
  const data = state.processedData;
  const startIdx = (state.currentPage - 1) * state.pageSize;
  const endIdx = Math.min(startIdx + state.pageSize, data.length);
  const pageData = data.slice(startIdx, endIdx);
  const totalPages = Math.ceil(data.length / state.pageSize) || 1;

  elements.tableHeaders.innerHTML = '';
  state.headers.forEach(header => {
    const th = document.createElement('th');
    th.textContent = header;
    
    if (state.sortColumn === header) {
      th.classList.add(state.sortDirection === 'asc' ? 'sort-asc' : 'sort-desc');
    }

    th.addEventListener('click', () => {
      if (state.sortColumn === header) {
        state.sortDirection = state.sortDirection === 'asc' ? 'desc' : 'asc';
      } else {
        state.sortColumn = header;
        state.sortDirection = 'asc';
      }
      applyFiltersAndSearch();
      renderTable();
    });
    elements.tableHeaders.appendChild(th);
  });

  elements.tableBody.innerHTML = '';
  if (pageData.length === 0) {
    const tr = document.createElement('tr');
    const td = document.createElement('td');
    td.colSpan = state.headers.length;
    td.style.textAlign = 'center';
    td.style.color = 'var(--text-muted)';
    td.style.padding = '2rem';
    td.textContent = 'No matching travel records found.';
    tr.appendChild(td);
    elements.tableBody.appendChild(tr);
  } else {
    pageData.forEach(row => {
      const tr = document.createElement('tr');
      state.headers.forEach(header => {
        const td = document.createElement('td');
        const val = row[header];
        
        if (val === null) {
          td.textContent = '-';
          td.style.color = 'var(--text-muted)';
        } else if (typeof val === 'number') {
          if (header.toLowerCase().includes('rating') || header.toLowerCase().includes('score')) {
            td.textContent = val.toFixed(2);
          } else {
            td.textContent = val.toLocaleString();
          }
        } else {
          td.textContent = val;
        }
        
        tr.appendChild(td);
      });
      elements.tableBody.appendChild(tr);
    });
  }

  elements.tableInfo.textContent = data.length > 0 
    ? `Showing ${startIdx + 1} to ${endIdx} of ${data.length} records` 
    : 'Showing 0 to 0 of 0 records';

  elements.prevPageBtn.disabled = state.currentPage === 1;
  elements.nextPageBtn.disabled = state.currentPage === totalPages;

  elements.pageNumberGroup.innerHTML = '';
  const maxButtons = 5;
  let startPage = Math.max(1, state.currentPage - Math.floor(maxButtons / 2));
  let endPage = Math.min(totalPages, startPage + maxButtons - 1);
  
  if (endPage - startPage + 1 < maxButtons) {
    startPage = Math.max(1, endPage - maxButtons + 1);
  }

  for (let i = startPage; i <= endPage; i++) {
    const btn = document.createElement('button');
    btn.className = `pagination-btn ${state.currentPage === i ? 'active' : ''}`;
    btn.textContent = i;
    btn.addEventListener('click', () => {
      state.currentPage = i;
      renderTable();
    });
    elements.pageNumberGroup.appendChild(btn);
  }
}

function renderInsights() {
  const data = state.processedData;
  elements.insightsList.innerHTML = '';

  if (data.length === 0) {
    elements.insightsList.innerHTML = '<p style="color: var(--text-muted)">No active dataset records to generate insights.</p>';
    renderCorrelationMatrix([]);
    return;
  }

  const insights = [];
  const numericCols = state.headers.filter(h => state.dataTypes[h] === 'numeric');

  const correlations = [];
  for (let i = 0; i < numericCols.length; i++) {
    for (let j = i + 1; j < numericCols.length; j++) {
      const colA = numericCols[i];
      const colB = numericCols[j];
      const r = getPearsonCorrelation(data, colA, colB);
      if (!isNaN(r)) {
        correlations.push({ colA, colB, r, absR: Math.abs(r) });
      }
    }
  }

  correlations.sort((a, b) => b.absR - a.absR);

  if (state.activeDatasetName === 'tourism') {
    const yieldData = data.map(row => {
      const rev = Number(row.Revenue_Billions) || 0;
      const arr = Number(row.Arrivals_Millions) || 0;
      const yieldPerVis = arr > 0 ? (rev * 1000) / arr : 0;
      return { destination: row.Destination, yieldVal: yieldPerVis, year: row.Year };
    });

    yieldData.sort((a, b) => b.yieldVal - a.yieldVal);
    if (yieldData.length > 0) {
      insights.push({
        title: 'Highest Economic Value Destination',
        desc: `**${yieldData[0].destination}** generates the highest average economic yield of **$${Math.round(yieldData[0].yieldVal)} per visitor** (based on ${yieldData[0].year} receipts), indicating a highly premium tourist profile.`,
        type: 'info',
        iconName: 'globe'
      });
    }

    const stayExpCorr = correlations.find(c => 
      (c.colA === 'Avg_Stay_Days' && c.colB === 'Expenditure_Per_Visitor_USD') || 
      (c.colB === 'Avg_Stay_Days' && c.colA === 'Expenditure_Per_Visitor_USD')
    );
    if (stayExpCorr && stayExpCorr.absR > 0.4) {
      insights.push({
        title: 'Stay Duration impacts Tourism Expenditure',
        desc: `There is a **${stayExpCorr.r > 0 ? 'positive' : 'negative'} correlation (${stayExpCorr.r.toFixed(2)})** between Average Stay Duration and Expenditure per Visitor. Longer tourist stays are directly tied to significantly higher in-destination spending.`,
        type: 'trend',
        iconName: 'trending-up'
      });
    }

    const avgStayMean = getMean(data, 'Avg_Stay_Days');
    const avgStaySD = getStandardDeviation(data, 'Avg_Stay_Days', avgStayMean);
    const outliers = data.filter(row => row.Avg_Stay_Days > avgStayMean + 1.8 * avgStaySD);
    if (outliers.length > 0) {
      const names = [...new Set(outliers.map(o => o.Destination))].join(', ');
      insights.push({
        title: 'Extended Stay Outliers Detected',
        desc: `**${names}** has exceptionally long tourist stay durations (Mean stay is over **${(avgStayMean + 1.8 * avgStaySD).toFixed(1)} days** compared to the global average of **${avgStayMean.toFixed(1)} days**).`,
        type: 'warning',
        iconName: 'alert-circle'
      });
    }
  } 
  else if (state.activeDatasetName === 'flight') {
    const summerPrices = data.filter(row => row.Month === 'July' || row.Month === 'August');
    const offPeakPrices = data.filter(row => row.Month === 'January' || row.Month === 'October' || row.Month === 'February');
    
    if (summerPrices.length > 0 && offPeakPrices.length > 0) {
      const avgSummer = getMean(summerPrices, 'Avg_Ticket_Price_USD');
      const avgOff = getMean(offPeakPrices, 'Avg_Ticket_Price_USD');
      const percentDiff = ((avgSummer - avgOff) / avgOff) * 100;
      
      insights.push({
        title: 'Airfare Seasonality Peak',
        desc: `Summer flights (July/August) cost **${percentDiff.toFixed(0)}% more** on average ($${Math.round(avgSummer)}) compared to shoulder and winter months ($${Math.round(avgOff)}). Booking during off-peak periods yields massive savings.`,
        type: 'trend',
        iconName: 'trending-up'
      });
    }

    const carriers = [...new Set(data.map(row => row.Carrier))];
    const carrierDelays = carriers.map(c => {
      const carrierRows = data.filter(row => row.Carrier === c);
      return { carrier: c, avgDelay: getMean(carrierRows, 'Avg_Delay_Minutes') };
    }).sort((a, b) => a.avgDelay - b.avgDelay);

    if (carrierDelays.length > 1) {
      const best = carrierDelays[0];
      const worst = carrierDelays[carrierDelays.length - 1];
      insights.push({
        title: 'Carrier Reliability Variance',
        desc: `**${best.carrier}** is the most reliable carrier with an average delay of only **${best.avgDelay.toFixed(1)} minutes**. Conversely, **${worst.carrier}** exhibits the highest delays, averaging **${worst.avgDelay.toFixed(1)} minutes** per flight.`,
        type: 'info',
        iconName: 'plane'
      });
    }

    const leadPriceCorr = correlations.find(c => 
      (c.colA === 'Booking_Lead_Time_Days' && c.colB === 'Avg_Ticket_Price_USD') || 
      (c.colB === 'Booking_Lead_Time_Days' && c.colA === 'Avg_Ticket_Price_USD')
    );
    if (leadPriceCorr) {
      insights.push({
        title: 'Booking Window Optimization',
        desc: `A correlation of **${leadPriceCorr.r.toFixed(2)}** exists between booking lead time and average fare. **${leadPriceCorr.r < 0 ? 'Fares tend to drop' : 'Fares rise significantly'}** as lead time grows, signifying that bookings made ${leadPriceCorr.r < 0 ? 'earlier' : 'closer to departure'} are financially optimal.`,
        type: 'trend',
        iconName: 'trending-up'
      });
    }
  } 
  else if (state.activeDatasetName === 'hotel') {
    const types = [...new Set(data.map(row => row.Traveler_Type))];
    const typeRatings = types.map(t => {
      const rows = data.filter(row => row.Traveler_Type === t);
      return { type: t, avgOverall: getMean(rows, 'Overall_Score') };
    }).sort((a,b) => b.avgOverall - a.avgOverall);

    if (typeRatings.length > 0) {
      insights.push({
        title: 'Traveler Segmentation Ratings',
        desc: `**${typeRatings[0].type} travelers** express the highest accommodation satisfaction, averaging an overall review score of **${typeRatings[0].avgOverall.toFixed(2)}/5.0**.`,
        type: 'info',
        iconName: 'users'
      });
    }

    const priceValCorr = correlations.find(c => 
      (c.colA === 'Price_Per_Night_USD' && c.colB === 'Value_Rating') || 
      (c.colB === 'Price_Per_Night_USD' && c.colA === 'Value_Rating')
    );
    if (priceValCorr && priceValCorr.r < -0.4) {
      insights.push({
        title: 'The Luxury Value Penalty',
        desc: `There is a strong negative correlation of **${priceValCorr.r.toFixed(2)}** between room price and value rating. Guests paying premium rates have substantially higher expectations, leading to lower perceived 'Value' ratings.`,
        type: 'warning',
        iconName: 'alert-circle'
      });
    }

    const posReviews = data.filter(r => r.Review_Sentiment === 'Positive');
    const mixedReviews = data.filter(r => r.Review_Sentiment === 'Mixed' || r.Review_Sentiment === 'Negative');
    if (posReviews.length > 0 && mixedReviews.length > 0) {
      const avgPosScore = getMean(posReviews, 'Overall_Score');
      const avgMixScore = getMean(mixedReviews, 'Overall_Score');
      insights.push({
        title: 'Sentiment Alignment',
        desc: `Positive sentiment text reviews align with an overall score of **${avgPosScore.toFixed(2)}/5.0**, whereas Mixed/Negative reviews average a score of **${avgMixScore.toFixed(2)}/5.0**.`,
        type: 'info',
        iconName: 'smile'
      });
    }
  } 
  else {
    if (correlations.length > 0) {
      const top = correlations[0];
      const direction = top.r > 0 ? 'positive' : 'negative';
      const strength = top.absR > 0.75 ? 'strong' : top.absR > 0.4 ? 'moderate' : 'weak';
      
      insights.push({
        title: 'Primary Data Correlation',
        desc: `The strongest correlation in your custom travel dataset is between **${top.colA}** and **${top.colB}** (r = **${top.r.toFixed(2)}**, reflecting a **${strength} ${direction}** connection).`,
        type: 'trend',
        iconName: 'trending-up'
      });
    }

    numericCols.forEach(col => {
      const mean = getMean(data, col);
      const sd = getStandardDeviation(data, col, mean);
      const colOutliers = data.filter(row => Math.abs((row[col] - mean)) > 2.2 * sd);
      
      if (colOutliers.length > 0 && colOutliers.length <= 3) {
        const labels = colOutliers.map(o => o[state.headers[0]] || o[col]).join(', ');
        insights.push({
          title: `Statistical Outliers in ${col}`,
          desc: `Identified records with anomalous values in **${col}**: **${labels}** lie outside 95% of standard sample distributions.`,
          type: 'warning',
          iconName: 'alert-circle'
        });
      }
    });
  }

  insights.forEach(ins => {
    const card = document.createElement('div');
    card.className = 'glass-card insight-card';
    
    let svgIcon = '';
    if (ins.iconName === 'trending-up') {
      svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"></polyline><polyline points="17 6 23 6 23 12"></polyline></svg>`;
    } else if (ins.iconName === 'alert-circle') {
      svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>`;
    } else if (ins.iconName === 'plane') {
      svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path><polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline><line x1="12" y1="22.08" x2="12" y2="12"></line></svg>`;
    } else {
      svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;
    }

    card.innerHTML = `
      <div class="insight-icon ${ins.type}">
        ${svgIcon}
      </div>
      <div class="insight-content">
        <h3 class="insight-card-title">${ins.title}</h3>
        <p class="insight-card-desc">${markdownToHTML(ins.desc)}</p>
      </div>
    `;
    elements.insightsList.appendChild(card);
  });

  renderCorrelationMatrix(numericCols);
}

function renderCorrelationMatrix(numericCols) {
  elements.correlationMatrixContainer.innerHTML = '';
  elements.matrixHeader.innerHTML = '';

  if (numericCols.length <= 1) {
    elements.correlationMatrixContainer.innerHTML = '<p style="color: var(--text-muted)">Need at least 2 numerical columns to render correlation matrix.</p>';
    return;
  }

  const gridWidth = numericCols.length + 1;
  elements.correlationMatrixContainer.style.gridTemplateColumns = `repeat(${gridWidth}, minmax(80px, 1fr))`;

  const emptyCell = document.createElement('div');
  emptyCell.className = 'matrix-header-cell';
  elements.correlationMatrixContainer.appendChild(emptyCell);

  numericCols.forEach(col => {
    const colHeader = document.createElement('div');
    colHeader.className = 'matrix-header-cell';
    colHeader.textContent = col.replace(/_USD|_Billions|_Millions|_Days|_Minutes/g, '');
    elements.correlationMatrixContainer.appendChild(colHeader);
  });

  const data = state.processedData;
  numericCols.forEach(rowCol => {
    const rowLabel = document.createElement('div');
    rowLabel.className = 'matrix-header-cell';
    rowLabel.style.fontWeight = 'bold';
    rowLabel.textContent = rowCol.replace(/_USD|_Billions|_Millions|_Days|_Minutes/g, '');
    elements.correlationMatrixContainer.appendChild(rowLabel);

    numericCols.forEach(colCol => {
      const cell = document.createElement('div');
      cell.className = 'matrix-cell';
      
      let corr = 1.0;
      if (rowCol !== colCol) {
        corr = getPearsonCorrelation(data, rowCol, colCol);
      }

      const formattedCorr = isNaN(corr) ? 'N/A' : corr.toFixed(2);
      cell.textContent = formattedCorr;

      if (isNaN(corr)) {
        cell.style.backgroundColor = 'rgba(255,255,255,0.05)';
        cell.style.color = 'var(--text-muted)';
      } else {
        let red = 17, green = 24, blue = 39;
        let opacity = Math.abs(corr);

        if (corr > 0) {
          red = Math.round(17 + (13 - 17) * opacity);
          green = Math.round(24 + (148 - 24) * opacity);
          blue = Math.round(39 + (136 - 39) * opacity);
        } else {
          red = Math.round(17 + (239 - 17) * opacity);
          green = Math.round(24 + (68 - 24) * opacity);
          blue = Math.round(39 + (68 - 39) * opacity);
        }

        cell.style.backgroundColor = `rgba(${red}, ${green}, ${blue}, ${0.15 + opacity * 0.75})`;
        cell.style.border = `1px solid rgba(${red}, ${green}, ${blue}, 0.3)`;
        cell.title = `Correlation between ${rowCol} and ${colCol}: ${formattedCorr}`;
      }

      elements.correlationMatrixContainer.appendChild(cell);
    });
  });
}

function getMean(array, key) {
  const values = array.map(item => Number(item[key])).filter(val => !isNaN(val) && val !== null);
  if (values.length === 0) return 0;
  const sum = values.reduce((s, v) => s + v, 0);
  return sum / values.length;
}

function getStandardDeviation(array, key, mean) {
  const values = array.map(item => Number(item[key])).filter(val => !isNaN(val) && val !== null);
  if (values.length <= 1) return 0;
  const sumSqDiff = values.reduce((s, v) => s + Math.pow(v - mean, 2), 0);
  return Math.sqrt(sumSqDiff / (values.length - 1));
}

function getPearsonCorrelation(array, xKey, yKey) {
  const pairs = [];
  array.forEach(item => {
    const x = Number(item[xKey]);
    const y = Number(item[yKey]);
    if (!isNaN(x) && !isNaN(y) && item[xKey] !== null && item[yKey] !== null) {
      pairs.push({ x, y });
    }
  });

  const n = pairs.length;
  if (n <= 1) return NaN;

  let sumX = 0, sumY = 0, sumXY = 0, sumXSq = 0, sumYSq = 0;
  pairs.forEach(p => {
    sumX += p.x;
    sumY += p.y;
    sumXY += (p.x * p.y);
    sumXSq += (p.x * p.x);
    sumYSq += (p.y * p.y);
  });

  const numerator = (n * sumXY) - (sumX * sumY);
  const denominator = Math.sqrt(((n * sumXSq) - (sumX * sumX)) * ((n * sumYSq) - (sumY * sumY)));
  
  if (denominator === 0) return 0;
  return numerator / denominator;
}

function getMissingCellCount(array) {
  let count = 0;
  array.forEach(row => {
    state.headers.forEach(h => {
      if (row[h] === null || row[h] === undefined || row[h] === '') {
        count++;
      }
    });
  });
  return count;
}

function markdownToHTML(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>');
}
