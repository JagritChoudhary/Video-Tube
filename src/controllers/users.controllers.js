import {asyncHandler} from "../utils/asyncHandler.js"
import {ApiError} from "../utils/ApiError.js"
import {User} from "../models/user.models.js"
import {uploadOnCloudinary,deleteFromCloudinary} from "../utils/cloudinary.js"
import {ApiResponse} from "../utils/ApiResponse.js"
import jwt from "jsonwebtoken";
import dotenv from "dotenv"
import { JsonWebTokenError } from "jsonwebtoken"
import { pipeline } from "stream"
dotenv.config();

const generateAccessAndRefreshToken = async (userId)=>{
    try {
        const user = await User.findById(userId)
    
        if (!user) {
            throw new ApiError(500,"User not found")
        }
        const accessToken = user.generateAccesstokens()
        const refreshToken = user.generateRefreshtokens ()
    
        user.refreshToken =refreshToken 
        await user.save({validateBeforesave:false})
        return {accessToken,refreshToken}
    } catch (error) {
        throw new ApiError(500,"Something went wrong while generating access and refresh tokens")
    }
}

const RegisterUser = asyncHandler(async (req,res) => {
    console.log(req.files);

    const {fullname ,email,username, password } =req.body

    if([fullname,email,username,password].some((field)=>field?.trim()==="")){
        throw new ApiError(400,"All feilds are required");
        
    }
  
   const existingUser =  await User.findOne({
        $or:[{username},{email}]
    })
    if(existingUser){
        throw new ApiError(409,"User with email or username already exists ");
    }

    const avatarLocalPath  = req.files?.avatar?.[0]?.path
    const coverLocalPath  = req.files?.coverImage?.[0]?.path

    if(!avatarLocalPath){
        throw new ApiError(400,"avatar file is missing")
    }
    

let avatar
try {
  avatar = await uploadOnCloudinary(avatarLocalPath)
  console.log("uploaded avatar",avatar);  
} catch (error) {
    console.log("error uploading avatar",error);
     throw new ApiError(500,"failed to load avatar")
    }
    
    let coverImage
try {
  coverImage = await uploadOnCloudinary(coverLocalPath)
  console.log("uploaded coverImage",coverImage);  
} catch (error) {
    console.log("error uploading coverImage",error);
     throw new ApiError(500,"failed to load coverImage")
    }


try {
    const user = await User.create({
        fullname ,
        avatar :avatar.secure_url,
        coverImage: coverImage?.secure_url||"",
        email,
        password,
        username:username.toLowerCase()
    })
    //to make life easier 
    const createdUser  =  await User.findById(user._id).select("-password -refreshToken")
    
    if (!createdUser) {
        throw new ApiError(500,"Something went wrong while registering a user"); 
        
    }
    return res
    .status(201)
    .json(new ApiResponse(200,createdUser,"User registered successfully"))
    
  
    
} catch (error) {
    console.log("real db error",error);
    console.log("user Creation is failed");
    if (avatar) {
        await deleteFromCloudinary(avatar.public_id)
    }
    if (coverImage) {
        await deleteFromCloudinary(coverImage.public_id)
    }
    throw new ApiError(500,"Something went wrong while registering a user and images were deleted")
}


})

const loginUser= asyncHandler(async(req,res)=>{
    //get data from body 
    const {email,username,password} = req.body

    if(!email){
        throw new ApiError(400,"Email is required")
    }
    //check for password as well 
    const user =  await User.findOne({
        $or:[{username},{email}]
    })

    if(!user){
        throw new ApiError(400,"User not found ")
    }
    //validate password
    const isPasswordvalid = await user.isPasswordCorrect(password)

    if (!isPasswordvalid) {
        throw new ApiError(401,"Invalid user credentials");
        
    }

        const{accessToken,refreshToken} = await generateAccessAndRefreshToken(user._id)

        const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

    const options={
        httpOnly: true, //makes cookie non modifiable by client side for security
        secure:process.env.NODE_ENV ="production",
    }

    return res
    .status(200)
    .cookie("accessToken",accessToken,options)
    .cookie("refreshToken",refreshToken,options)
    .json(new ApiResponse(200,
        {user:loggedInUser,accessToken,refreshToken},
        "User logged in successfully"
    )) //for mobile apps 
})

const logoutUser = asyncHandler(async (req,res) => {
    await User.findByIdAndUpdate(
      req.user._id,{
        $set:{
            refreshToken:undefined ,// depends on mongoose version
        }
      },
      {new:true}
    )
     const options={
        httpOnly: true, 
        secure:process.env.NODE_ENV ="production",
    }
    return res
    .status(200)
    .clearCookie("accessToken",options)
    .clearCookie("refreshToken",options)
    .json(new ApiResponse(200,{},"User logged out successfully")) 
})

const refreshAccessToken = asyncHandler(async (req,res) => {
    const incomingRefreshToken = req.cookies.refreshToken|| req.body.refreshToken

    if(!incomingRefreshToken){
        throw new ApiError(401,"Refresh token is required");
        
    }
     try {
         const decodedToken =   jwt.verify(incomingRefreshToken,
                process.env.REFRESH_TOKEN_SECRET
            )
         const user=   await User.findById(decodedToken?._id)
         if(!user){
            throw new ApiError(404,"invalid refresh token ");   }
         if (incomingRefreshToken!==user?.refreshToken) {
            throw new ApiError(401,"Invalid refresh token")
         }   
         const options = {
            httpOnly:true,
            secure:process.env.NODE_ENV ==="production",
         }
    const {accessToken,refreshToken:newRefreshtoken }  = await   generateAccessAndRefreshToken(user._id)

    return res
    .status(200)
    .cookie("accessToken",accessToken,options)
    .cookie("refreshToken",newRefreshtoken,options)
    .json(
        new ApiResponse(
            200,
            {accessToken,
            refreshToken:newRefreshtoken
            },
            "Access token refreshed successfully "
        )
    )

        } catch (error) {
            throw new ApiError(500,"Something went wrong while refreshing access token")
        }
})

const changeCurrentPassword = asyncHandler(async(req,res)=>{
    const {oldPassword,newPassword} =req.body

    const user = await User.findById(req.user?._id)

    //check password is correct
    const isPasswordvalid = await user.isPasswordCorrect(oldPassword)//returns a boolean value

    if (!isPasswordvalid) {
        throw new ApiError(401,"Invalid old password")
    }
    user.password =newPassword // we have encrypted this on models 
    
    await user.save({validateBeforesave:false})

    return res
    .status(200)
    .json(new ApiResponse(200,{},"Password changed successfully"))
})
const getCurrentUser = asyncHandler(async(req,res)=>{
    return res
            .status(200)
            .json(new ApiResponse(200,req.user,"Current user details"))
})
const updateAccountDetails= asyncHandler(async(req,res)=>{
    const{fullname,email}=req.body

    if (!fullname||!email) {
        throw new ApiError(400,"Fullname and Email is required")
    }
   const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
            $set:{
                fullname,
                email:email 
            }
        },
        {new:true} 
    ).select("-password -refreshToken")

    return res
    .status(200)
    .json(new ApiResponse(200,user,"User Account details updated successfully"))
})
const updateUserAvatar = asyncHandler(async(req,res)=>{
    const avatarLocalPath = req.file?.path

    if (!avatarLocalPath) {
        throw new ApiError(400,"File is required")
    }

    const avatar =await uploadOnCloudinary(avatarLocalPath)

    if (!avatar.url) {
        throw new ApiError(500,"Something went wrong while uploading Avatar")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,{
            $set:{
                avatar:avatar.url
            }
        },{new:true}
    ).select("-password -refreshToken")

    return res
    .status(200)
    .json(new ApiResponse(200,user,"User Avatar updated successfully"))
})
const updateUserCoverImage= asyncHandler(async(req,res)=>{
    const coverImgLocalPath = req.file?.path

    if (!coverImgLocalPath) {
         throw new ApiError(400,"File is required")
    }

    const coverImage = await uploadOnCloudinary(coverImgLocalPath)

    if (!coverImage) {
        throw new ApiError(500,"Something Went wrong while uploading cover img")
    }

    const user = await User.findByIdAndUpdate(
        req.user?._id,
        {
           $set:{
            coverImage:coverImage.url
           }
        },{new:true}
    ).select("-password -refreshToken")

    return res
    .status(200)
    .json(new ApiResponse(200,user,"CoverImage updated successfully"))

})

const getUserChannelProfile = asyncHandler(async (req,res) => {
   const {username} = req.params
   
   if (!username?.trim()) {
        throw new ApiError(400,"Username is required")
   }
 //await User.findby ye sab are qureying our db
   const channel = await User.aggregate(
    [
        {
            $match:{
                username:username?.toLowerCase()
            }
        },
        {
            $lookup:{
                from:"subscribtions",
                localField:"_id",
                foreignField:"channel",
                as:"subscribers"
            }
        },
        {
            $lookup:{
                from:"subscribtions",
                localField:"_id",
                foreignField:"channel",
                as:"subscribedTo"
            }
        },
        {
            $addFields:{
                subscribersCount:{
                    $size:"$subscribers"
                },
                ChannelSubscribedToCount:{
                    $size:"$subscribedTo"
                },
                isSubscribed:{
                    $cond:{
                        if:{$in:[req.user?._id,"subscribtions.subscriber"]}
                        ,then :true,
                        else:false
                    }
                }
            }
        },
        {
           
            $project:{
                
                fullname:1,
                username:1,
                email:1,
                avatar:1,
                coverImage:1,
                subscribersCount:1,
                ChannelSubscribedToCount:1,
                isSubscribed:1
            }
        }
    ]
   )
   if (!channel?.length) {
        throw new ApiError(400,"Channel not found");
   }
   console.log(channel[0])
   return res
   .status(200)
   .json(new ApiResponse(200,
    channel[0],
"Channel profile fetched successfully "))

})

const getwatchHistory= asyncHandler(async (req,res) => {
    const user = await User.aggregate([
        {
            $match:{
                _id:new mongoose.Types.ObjectId(req.user?._id)
            }
        },
        {$lookup:{
            from:"videos",
            localField:"watchHistory",
            foreignField:"_id",
            as:"WatchHistory",
                pipeline:[
                    {$lookup:{
                    from:"users",
                    localField:"owner",
                    foreignField:"_id",
                    as:"owner", 
                    pipeline:[{
                        $project:{
                            fullname:1,
                            username:1,
                            avatar:1
                        }
                    }]
                  
                }},
                {
                    $addFields:{
                        $first:"$owner"
                    }
                }
            ]
                
        }
    }
    
    ]) 

    return res
    .status(200)
    .json(new ApiResponse(200,user[0]?.WatchHistory,"Watch history fetched successfully"))
})


export{ RegisterUser,
        loginUser,
        refreshAccessToken,
        logoutUser,
        updateAccountDetails,
        updateUserAvatar,
        updateUserCoverImage,
        changeCurrentPassword,
        getCurrentUser,
        getUserChannelProfile,
        getwatchHistory}


