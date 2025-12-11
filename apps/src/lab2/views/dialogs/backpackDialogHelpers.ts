import {
  DuplicateFileError,
  getFileNameWithNumberSuffix,
  isDuplicateFileName,
  ProjectFile,
} from '@cdo/apps/codebridge';
import {DEFAULT_FOLDER_ID} from '@cdo/apps/codebridge/constants';
import BackpackClientApi from '@cdo/apps/sharedComponents/backpack/BackpackClientApi';
import HttpClient from '@cdo/apps/util/HttpClient';
import {createUuid} from '@cdo/apps/utils';

import {sendLab2AnalyticsEvent} from '../../utils';

export function validateBackpackFileName(
  selectedFile: string,
  projectFiles: Record<string, ProjectFile>,
  validationFile?: ProjectFile
) {
  let isDuplicateName = isDuplicateFileName({
    fileName: selectedFile,
    folderId: DEFAULT_FOLDER_ID,
    projectFiles,
    isStartMode: false,
    validationFile,
  });
  const isSupportFileName =
    isDuplicateName === DuplicateFileError.DUPLICATE_SUPPORT_FILE;
  let newFileName = selectedFile;
  while (isDuplicateName) {
    newFileName = getFileNameWithNumberSuffix(newFileName);
    isDuplicateName = isDuplicateFileName({
      fileName: newFileName,
      folderId: DEFAULT_FOLDER_ID,
      projectFiles,
      isStartMode: false,
      validationFile,
    });
  }
  return {isSupportFileName, newFileName};
}

export async function fetchFileContentAndImport(
  backpackApi: BackpackClientApi,
  newFile: (arg: {fileName: string; contents: string; url?: string}) => void,
  saveFile: (arg: {fileId: string; contents: string; url?: string}) => void,
  projectFiles: Record<string, ProjectFile>,
  channelId: string,
  selectedFileName: string,
  successMetric: string,
  onSuccess: () => void,
  onError: (errorMessage: string) => void,
  newFileName?: string
) {
  const response = await backpackApi.fetchFileResponse(selectedFileName);
  if (!response || response instanceof Error) {
    onError(`There was an error in getting ${selectedFileName}.`);
    return;
  }
  let fileContent = '';
  let url: string | undefined = undefined;
  if (response?.headers.get('Content-Type')?.startsWith('image/')) {
    // Handle image file content as a blob, and upload as an asset.
    // Store the url as the new file contents.
    const blob = await response.blob();
    const uuid = createUuid();
    const fileType = selectedFileName.split('.').pop();
    const uploadUrl = `/v3/assets/${channelId}/${uuid}.${fileType}`;
    try {
      await HttpClient.put(uploadUrl, blob);
    } catch (error) {
      onError(`There was an error in getting ${selectedFileName}.`);
      return;
    }
    url = uploadUrl;
  } else {
    fileContent = await response.text();
  }
  if (newFileName) {
    newFile({
      fileName: newFileName,
      contents: fileContent,
      url,
    });
  } else {
    const fileId = Object.keys(projectFiles).find(
      id =>
        projectFiles[id].name === selectedFileName &&
        projectFiles[id].folderId === DEFAULT_FOLDER_ID
    );
    if (fileId) {
      saveFile({fileId, contents: fileContent, url});
    }
  }
  sendLab2AnalyticsEvent(successMetric, {
    fileType: newFileName?.split('.').pop()?.toLowerCase() || '',
  });
  onSuccess();
}
