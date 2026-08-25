export class Exporter {
  static downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    // We can use chrome.downloads if we have the permission
    if (chrome.downloads) {
      chrome.downloads.download({
        url: url,
        filename: filename,
        saveAs: true
      }, () => {
        URL.revokeObjectURL(url);
      });
    } else {
      // Fallback for missing permission
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }

  static exportJSON(data, filename) {
    const content = JSON.stringify(data, null, 2);
    this.downloadFile(content, `${filename}.json`, 'application/json');
  }

  static exportCSV(data, filename, headers, rowMapper) {
    let content = headers.join(',') + '\n';
    data.forEach(item => {
      const row = rowMapper(item).map(val => `"${String(val).replace(/"/g, '""')}"`);
      content += row.join(',') + '\n';
    });
    this.downloadFile(content, `${filename}.csv`, 'text/csv');
  }

  static exportTXT(data, filename, formatMapper) {
    const content = data.map(formatMapper).join('\n');
    this.downloadFile(content, `${filename}.txt`, 'text/plain');
  }
}

